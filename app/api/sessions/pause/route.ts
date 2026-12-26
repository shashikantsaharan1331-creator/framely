import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { logAuditEvent } from "@/lib/audit";
import { computeSessionPauseState } from "@/lib/pause-state";

export async function POST(req: NextRequest) {
  try {
    let body: {
      sessionId?: unknown;
      action?: unknown;
      reason?: unknown;
      clubId?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const sessionId =
      typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const action =
      body.action === "resume"
        ? "resume"
        : body.action === "reject"
        ? "reject"
        : "pause";
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }
    if (action === "pause" && (reason.length < 3 || reason.length > 200)) {
      return NextResponse.json(
        { error: "Pause reason is required (3–200 characters)" },
        { status: 400 }
      );
    }

    const { data: session, error: sessErr } = await supabaseAdmin
      .from("sessions")
      .select("id, table_id, status, stopped_at")
      .eq("id", sessionId)
      .maybeSingle();

    if (sessErr) {
      return NextResponse.json({ error: sessErr.message }, { status: 500 });
    }
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const { data: table } = await supabaseAdmin
      .from("tables")
      .select("club_id")
      .eq("id", session.table_id)
      .maybeSingle();

    const auth = await verifyClubStaffOrOwnerPin(
      req,
      (typeof body.clubId === "string" ? body.clubId : null) ?? table?.club_id
    );
    if (!auth.ok) {
      return NextResponse.json(
        { error: "Staff or Owner PIN required" },
        { status: 401 }
      );
    }

    if (session.status !== "running" || session.stopped_at) {
      return NextResponse.json(
        { error: "Only active running sessions can be paused or resumed" },
        { status: 409 }
      );
    }

    const pauseActions = [
      "pause_requested",
      "pause_rejected",
      "session_paused",
      "session_resumed",
    ];

    const { data: pauseLogs } = await supabaseAdmin
      .from("audit_logs")
      .select("action, reason, created_at")
      .eq("session_id", session.id)
      .in("action", pauseActions)
      .order("created_at", { ascending: true });

    const currentPause = computeSessionPauseState(pauseLogs ?? [], Date.now());

    if (action === "pause" && currentPause.isPaused) {
      return NextResponse.json({ pauseState: currentPause, alreadyPaused: true });
    }
    if (action === "resume" && !currentPause.isPaused) {
      return NextResponse.json({
        pauseState: currentPause,
        alreadyRunning: true,
      });
    }

    await logAuditEvent({
      sessionId: session.id,
      action:
        action === "pause"
          ? "session_paused"
          : action === "reject"
          ? "pause_rejected"
          : "session_resumed",
      reason:
        action === "pause"
          ? reason
          : action === "reject"
          ? reason || "Pause request declined by staff"
          : reason || "Frame resumed by staff",
    });

    const { data: updatedLogs } = await supabaseAdmin
      .from("audit_logs")
      .select("action, reason, created_at")
      .eq("session_id", session.id)
      .in("action", pauseActions)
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
