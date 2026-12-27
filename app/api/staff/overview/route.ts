import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { getLanOrigin } from "@/lib/network";
import { parsePlayerAuditReason } from "@/lib/player-info";
import {
  getClubMetaConfig,
  getEffectiveTablePricing,
  resolveClub,
} from "@/lib/club-config";
import { computeSessionPauseState } from "@/lib/pause-state";
import { computePaymentVerificationState } from "@/lib/payment-state";
import { listClubWaitlist } from "@/lib/waitlist";

export async function GET(req: NextRequest) {
  const clubKey = req.nextUrl.searchParams.get("clubKey");
  const club = await resolveClub(clubKey);
  if (!club) {
    return NextResponse.json({ error: "Club not found" }, { status: 404 });
  }

  const auth = await verifyClubStaffOrOwnerPin(req, club.id);
  if (!auth.ok) {
    return NextResponse.json(
      {
        error: auth.error || "Invalid PIN",
        staffLocked: Boolean(auth.staffLocked),
        remainingAttempts: auth.remainingAttempts,
      },
      { status: auth.staffLocked ? 423 : auth.locked ? 429 : 401 }
    );
  }

  const [config, waitlist] = await Promise.all([
    getClubMetaConfig(club.id, club.name, club.created_at),
    listClubWaitlist(club.id),
  ]);

  const { data: tables, error: tablesErr } = await supabaseAdmin
    .from("tables")
    .select("id, club_id, label, rate_per_min, status, clubs(name, upi_id)")
    .eq("club_id", club.id)
    .order("label", { ascending: true });

  if (tablesErr) {
    return NextResponse.json({ error: tablesErr.message }, { status: 500 });
  }

  const tableIds = (tables ?? []).map((t) => t.id);
  const { data: sessions, error: sessionsErr } =
    tableIds.length > 0
      ? await supabaseAdmin
          .from("sessions")
          .select("*")
          .in("table_id", tableIds)
          .in("status", [
            "active",
            "running",
            "stop_requested",
            "unpaid",
            "awaiting_payment",
          ])
          .order("created_at", { ascending: false })
      : { data: [], error: null };

  if (sessionsErr) {
    return NextResponse.json({ error: sessionsErr.message }, { status: 500 });
  }

  const sessionIds = (sessions ?? []).map((s) => s.id);
  const playerMap = new Map<
    string,
    { playerName: string | null; playerPhone: string | null; playerCount: number }
  >();
  const pauseLogsMap = new Map<
    string,
    Array<{ action: string; reason: string | null; created_at: string }>
  >();
  const paymentLogsMap = new Map<
    string,
    Array<{ action: string; reason: string | null; created_at: string }>
  >();

  if (sessionIds.length > 0) {
    const { data: logs } = await supabaseAdmin
      .from("audit_logs")
      .select("session_id, action, reason, created_at")
      .in("session_id", sessionIds)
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

    for (const log of logs ?? []) {
      if (!log.session_id) continue;
      if (log.action === "session_started") {
        playerMap.set(log.session_id, parsePlayerAuditReason(log.reason));
      } else if (
        log.action === "payment_claimed" ||
        log.action === "payment_rejected"
      ) {
        const list = paymentLogsMap.get(log.session_id) ?? [];
        list.push(log);
        paymentLogsMap.set(log.session_id, list);
      } else {
        const list = pauseLogsMap.get(log.session_id) ?? [];
        list.push(log);
        pauseLogsMap.set(log.session_id, list);
      }
    }
  }

  const nowMs = Date.now();
  const enriched = (tables ?? []).map((t) => {
    const activeSession = (sessions ?? []).find((s) => s.table_id === t.id) ?? null;
    const player = activeSession ? playerMap.get(activeSession.id) : undefined;
    const pauseState = activeSession
      ? computeSessionPauseState(pauseLogsMap.get(activeSession.id) ?? [], nowMs)
      : null;
    const paymentState = activeSession
      ? computePaymentVerificationState(paymentLogsMap.get(activeSession.id) ?? [])
      : null;
    const raw = (activeSession ?? {}) as Record<string, unknown>;
    const rowName =
      typeof raw.player_name === "string" ? raw.player_name : null;
    const rowPhone =
      typeof raw.player_phone === "string" ? raw.player_phone : null;

    return {
      ...t,
      pricing: getEffectiveTablePricing(config, t.id),
      session: activeSession
        ? {
            ...activeSession,
            player_name: rowName ?? player?.playerName ?? null,
            player_phone: rowPhone ?? player?.playerPhone ?? null,
            player_count: player?.playerCount ?? 2,
            is_paused: pauseState?.isPaused ?? false,
            paused_at: pauseState?.pausedAt ?? null,
            total_paused_sec: pauseState?.totalPausedSec ?? 0,
            pause_reason: pauseState?.lastPauseReason ?? null,
            pause_requested: pauseState?.pauseRequested ?? false,
            pause_request_reason: pauseState?.pauseRequestReason ?? null,
            payment_verification: paymentState ?? undefined,
          }
        : null,
    };
  });

  return NextResponse.json({
    club: { id: club.id, name: club.name, slug: config.slug },
    subscription: config.subscription,
    tables: enriched,
    waitlist,
    lanOrigin: getLanOrigin(req),
    serverNow: new Date(nowMs).toISOString(),
  });
}
