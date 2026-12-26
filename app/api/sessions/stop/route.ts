import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { computeFinalSessionBill } from "@/lib/session-calc";

export async function POST(req: NextRequest) {
  try {
    let body: { sessionId?: unknown; tableId?: unknown; clubId?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const tableId = typeof body.tableId === "string" ? body.tableId.trim() : "";

    if (!sessionId && !tableId) {
      return NextResponse.json(
        { error: "sessionId or tableId is required" },
        { status: 400 }
      );
    }

    const query = supabaseAdmin
      .from("sessions")
      .select("id, table_id, status, started_at, stopped_at, amount_due");

    const { data: session, error: sessionErr } = sessionId
      ? await query.eq("id", sessionId).maybeSingle()
      : await query
          .eq("table_id", tableId)
          .in("status", ["active", "running", "stop_requested"])
          .order("created_at", { ascending: false })
          .limit(1)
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

    if (session.status === "paid" || session.status === "cancelled") {
      return NextResponse.json(
        { error: "Session is already closed" },
        { status: 409 }
      );
    }

    if (session.stopped_at) {
      return NextResponse.json({ session, alreadyStopped: true });
    }

    const stoppedAt = new Date();
    const { billedMinutes, amountDue, totalPausedSec } =
      await computeFinalSessionBill({
        sessionId: session.id,
        tableId: table.id,
        clubId: table.club_id,
        startedAt: session.started_at,
        hourlyRate: Number(table.rate_per_min),
        endTime: stoppedAt,
      });

    const { data: updatedSession, error: updateSessionErr } = await supabaseAdmin
      .from("sessions")
      .update({
        status: "stop_requested",
        stopped_at: stoppedAt.toISOString(),
        amount_due: amountDue,
      })
      .eq("id", session.id)
      .select(
        "id, table_id, started_at, stopped_at, amount_due, status, payment_method"
      )
      .single();

    if (updateSessionErr || !updatedSession) {
      return NextResponse.json(
        { error: updateSessionErr?.message || "Failed to stop session" },
        { status: 500 }
      );
    }

    const { error: updateTableErr } = await supabaseAdmin
      .from("tables")
      .update({ status: "stop_requested" })
      .eq("id", session.table_id);

    if (updateTableErr) {
      return NextResponse.json({ error: updateTableErr.message }, { status: 500 });
    }

    await logAuditEvent({
      sessionId: updatedSession.id,
      action: "session_stopped",
      reason: `Stopped at ₹${amountDue.toFixed(2)} (${billedMinutes} min${
        totalPausedSec > 0 ? `, paused ${Math.round(totalPausedSec / 60)}m` : ""
      })`,
    });

    return NextResponse.json({ session: updatedSession });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
