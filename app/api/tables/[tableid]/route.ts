import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { parsePlayerAuditReason } from "@/lib/player-info";
import { computeSessionPauseState } from "@/lib/pause-state";
import {
  computePaymentVerificationState,
  type PaymentVerificationState,
} from "@/lib/payment-state";
import { getClubMetaConfig, getEffectiveTablePricing } from "@/lib/club-config";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ tableid: string }> }
) {
  const { tableid } = await params;

  const { data: table, error } = await supabaseAdmin
    .from("tables")
    .select("id, club_id, label, rate_per_min, status, clubs(id, name, upi_id, created_at)")
    .eq("id", tableid)
    .single();

  if (error || !table) {
    return NextResponse.json(
      { error: error?.message || "Table not found" },
      { status: 404 }
    );
  }

  const clubRaw = Array.isArray(table.clubs) ? table.clubs[0] : table.clubs;
  const config = clubRaw
    ? await getClubMetaConfig(clubRaw.id, clubRaw.name, clubRaw.created_at)
    : null;
  const pricing = config ? getEffectiveTablePricing(config, table.id) : null;

  const { data: session } = await supabaseAdmin
    .from("sessions")
    .select("*")
    .eq("table_id", tableid)
    .in("status", ["running", "stop_requested"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nowMs = Date.now();
  let enrichedSession: (typeof session & {
    player_name?: string | null;
    player_phone?: string | null;
    player_count?: number;
    is_paused?: boolean;
    paused_at?: string | null;
    total_paused_sec?: number;
    pause_reason?: string | null;
    pause_requested?: boolean;
    pause_request_reason?: string | null;
    payment_verification?: PaymentVerificationState;
  }) | null = session;

  if (session) {
    const row = session as Record<string, unknown>;
    const existingName =
      typeof row.player_name === "string" ? row.player_name : null;
    const existingPhone =
      typeof row.player_phone === "string" ? row.player_phone : null;

    const { data: logs } = await supabaseAdmin
      .from("audit_logs")
      .select("action, reason, created_at")
      .eq("session_id", session.id)
      .in("action", [
        "session_started",
        "pause_requested",
        "pause_rejected",
        "session_paused",
        "session_resumed",
        "payment_claimed",
        "payment_rejected",
      ])
      .order("created_at", { ascending: true });

    const startLog = (logs ?? []).find((l) => l.action === "session_started");
    const parsed = parsePlayerAuditReason(startLog?.reason);
    const pauseState = computeSessionPauseState(logs ?? [], nowMs);
    const paymentState = computePaymentVerificationState(logs ?? []);

    enrichedSession = {
      ...session,
      player_name: existingName ?? parsed.playerName,
      player_phone: existingPhone ?? parsed.playerPhone,
      player_count: parsed.playerCount,
      is_paused: pauseState.isPaused,
      paused_at: pauseState.pausedAt,
      total_paused_sec: pauseState.totalPausedSec,
      pause_reason: pauseState.lastPauseReason,
      pause_requested: pauseState.pauseRequested,
      pause_request_reason: pauseState.pauseRequestReason,
      payment_verification: paymentState,
    };
  }

  return NextResponse.json({
    table: {
      ...table,
      club_slug: config?.slug ?? null,
      pricing,
      subscription: config?.subscription ?? null,
    },
    session: enrichedSession,
    serverNow: new Date(nowMs).toISOString(),
  });
}
