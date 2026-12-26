import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";
import { computeSessionPauseState } from "@/lib/pause-state";

export async function POST(req: Request) {
  try {
    let body: { sessionId?: unknown; reason?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const sessionId =
      typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const reason =
      typeof body.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 160)
        : "Short break requested by player";

    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }

    const { data: session, error: sessErr } = await supabaseAdmin
      .from("sessions")
      .select("id, status, stopped_at")
      .eq("id", sessionId)
      .maybeSingle();

    if (sessErr) {
      return NextResponse.json({ error: sessErr.message }, { status: 500 });
    }
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    if (session.status !== "running" || session.stopped_at) {
      return NextResponse.json(
        { error: "Only active running sessions can request a pause" },
        { status: 409 }
      );
    }

    const { data: logs } = await supabaseAdmin
      .from("audit_logs")
      .select("action, reason, created_at")
      .eq("session_id", session.id)
      .in("action", [
        "pause_requested",
        "pause_rejected",
        "session_paused",
        "session_resumed",
      ])
      .order("created_at", { ascending: true });

    const current = computeSessionPauseState(logs ?? [], Date.now());
    if (current.isPaused) {
      return NextResponse.json({ pauseState: current, alreadyPaused: true });
    }
    if (current.pauseRequested) {
      return NextResponse.json({
        pauseState: current,
        alreadyRequested: true,
      });
    }

    await logAuditEvent({
      sessionId: session.id,
      action: "pause_requested",
      reason,
    });

    const { data: updatedLogs } = await supabaseAdmin
      .from("audit_logs")
      .select("action, reason, created_at")
      .eq("session_id", session.id)
      .in("action", [
        "pause_requested",
        "pause_rejected",
        "session_paused",
        "session_resumed",
      ])
      .order("created_at", { ascending: true });

    return NextResponse.json({
      pauseState: computeSessionPauseState(updatedLogs ?? [], Date.now()),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
