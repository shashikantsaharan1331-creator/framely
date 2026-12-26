import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    let body: { sessionId?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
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

    if (session.status === "paid" || session.status === "cancelled") {
      return NextResponse.json(
        { error: "Session is already closed" },
        { status: 409 }
      );
    }

    if (session.status === "stop_requested") {
      return NextResponse.json({ session, alreadyRequested: true });
    }

    const { data: updatedSession, error: updateSessionErr } = await supabaseAdmin
      .from("sessions")
      .update({ status: "stop_requested" })
      .eq("id", session.id)
      .select("id, table_id, started_at, stopped_at, amount_due, status, payment_method")
      .single();

    if (updateSessionErr || !updatedSession) {
      return NextResponse.json(
        { error: updateSessionErr?.message || "Failed to request stop" },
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
      action: "stop_requested",
      reason: "Player requested stop",
    });

    return NextResponse.json({ session: updatedSession });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
