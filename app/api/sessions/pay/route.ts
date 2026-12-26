import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { computeFinalSessionBill } from "@/lib/session-calc";

export async function POST(req: NextRequest) {
  try {
    let body: { sessionId?: unknown; method?: unknown; clubId?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const method =
      typeof body.method === "string" ? body.method.trim().toLowerCase() : "";

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
    }
    if (method !== "cash" && method !== "upi") {
      return NextResponse.json(
        { error: "method must be 'cash' or 'upi'" },
        { status: 400 }
      );
    }

    const { data: session, error: sessionErr } = await supabaseAdmin
      .from("sessions")
      .select("id, table_id, status, started_at, stopped_at, amount_due")
      .eq("id", sessionId)
      .maybeSingle();

    if (sessionErr) {
      return NextResponse.json({ error: sessionErr.message }, { status: 500 });
    }
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const { data: table, error: tableErr } = await supabaseAdmin
      .from("tables")
      .select("id, club_id, rate_per_min")
      .eq("id", session.table_id)
      .maybeSingle();

    if (tableErr || !table) {
      return NextResponse.json(
        { error: tableErr?.message || "Table not found" },
        { status: tableErr ? 500 : 404 }
      );
    }

    const auth = await verifyClubStaffOrOwnerPin(
      req,
      (typeof body.clubId === "string" ? body.clubId : null) ?? table.club_id
    );
    if (!auth.ok) {
      return NextResponse.json(
        { error: "Staff or Owner PIN required" },
        { status: 401 }
      );
    }

    if (session.status === "paid") {
      return NextResponse.json({ session, alreadyPaid: true });
    }
    if (session.status === "cancelled") {
      return NextResponse.json(
        { error: "Cancelled session cannot be paid" },
        { status: 409 }
      );
    }

    const now = new Date();
    let stoppedAt = session.stopped_at;
    let amountDue = session.amount_due;

    if (!stoppedAt || amountDue == null) {
      const endDate = stoppedAt ? new Date(stoppedAt) : now;
      const bill = await computeFinalSessionBill({
        sessionId: session.id,
        tableId: table.id,
        clubId: table.club_id,
        startedAt: session.started_at,
        hourlyRate: Number(table.rate_per_min),
        endTime: endDate,
      });

      if (!stoppedAt) stoppedAt = now.toISOString();
      if (amountDue == null) amountDue = bill.amountDue;
    }

    const { data: updatedSession, error: updateSessionErr } = await supabaseAdmin
      .from("sessions")
      .update({
        status: "paid",
        payment_method: method,
        stopped_at: stoppedAt,
        amount_due: amountDue,
      })
      .eq("id", session.id)
      .select(
        "id, table_id, started_at, stopped_at, amount_due, status, payment_method"
      )
      .single();

    if (updateSessionErr || !updatedSession) {
      return NextResponse.json(
        { error: updateSessionErr?.message || "Failed to mark session paid" },
        { status: 500 }
      );
    }

    const { error: updateTableErr } = await supabaseAdmin
      .from("tables")
      .update({ status: "idle" })
      .eq("id", session.table_id);

    if (updateTableErr) {
      return NextResponse.json({ error: updateTableErr.message }, { status: 500 });
    }

    const paidAmount = Number(updatedSession.amount_due ?? 0).toFixed(2);
    await logAuditEvent({
      sessionId: updatedSession.id,
      action: method === "cash" ? "session_paid_cash" : "session_paid_upi",
      reason: `Settled ₹${paidAmount} via ${method.toUpperCase()}`,
    });

    return NextResponse.json({ session: updatedSession, tableStatus: "idle" });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
