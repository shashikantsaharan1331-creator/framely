import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { logAuditEvent } from "@/lib/audit";
import { computeFinalSessionBill } from "@/lib/session-calc";

export async function POST(req: NextRequest) {
  try {
    let body: { sessionId?: unknown; reason?: unknown; clubId?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
    }
    if (reason.length < 5 || reason.length > 240) {
      return NextResponse.json(
        { error: "Cancel reason must be between 5 and 240 characters" },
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

    const { data: table } = await supabaseAdmin
      .from("tables")
      .select("id, club_id, rate_per_min")
      .eq("id", session.table_id)
      .maybeSingle();

    const auth = await verifyClubStaffOrOwnerPin(
      req,
      (typeof body.clubId === "string" ? body.clubId : null) ?? table?.club_id
    );
    if (!auth.ok) {
      return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });
    }

    if (session.status === "paid") {
      return NextResponse.json(
        { error: "Paid sessions cannot be cancelled" },
        { status: 409 }
      );
    }
    if (session.status === "cancelled") {
      return NextResponse.json({ session, alreadyCancelled: true });
    }

    const now = new Date();
    const endDate = session.stopped_at ? new Date(session.stopped_at) : now;
    const bill = table
      ? await computeFinalSessionBill({
          sessionId: session.id,
          tableId: table.id,
          clubId: table.club_id,
          startedAt: session.started_at,
          hourlyRate: Number(table.rate_per_min ?? 0),
          endTime: endDate,
        })
      : { billedMinutes: 1, amountDue: 0 };

    const estAmount =
      session.amount_due != null ? Number(session.amount_due) : bill.amountDue;

    const { data: updatedSession, error: updateSessionErr } = await supabaseAdmin
      .from("sessions")
      .update({
        status: "cancelled",
        stopped_at: session.stopped_at ?? now.toISOString(),
        amount_due: 0,
      })
      .eq("id", session.id)
      .select(
        "id, table_id, started_at, stopped_at, amount_due, status, payment_method"
      )
      .single();

    if (updateSessionErr || !updatedSession) {
      return NextResponse.json(
        { error: updateSessionErr?.message || "Failed to cancel session" },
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

    await logAuditEvent({
      sessionId: updatedSession.id,
      action: "session_cancelled",
      reason: `${reason} (elapsed ${bill.billedMinutes}m, est. ₹${estAmount.toFixed(2)})`,
    });

    return NextResponse.json({ session: updatedSession, tableStatus: "idle" });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
