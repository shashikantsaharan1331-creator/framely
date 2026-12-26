import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  getClubMetaConfig,
  getEffectiveTablePricing,
  resolveClub,
} from "@/lib/club-config";
import { computeSessionPauseState } from "@/lib/pause-state";
import { parsePlayerAuditReason } from "@/lib/player-info";
import { calculateHourlyBill } from "@/lib/billing";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ clubKey: string }> }
) {
  try {
    const { clubKey } = await params;
    const decodedKey = decodeURIComponent(clubKey);
    const club = await resolveClub(
      decodedKey === "default" ? null : decodedKey
    );

    if (!club) {
      return NextResponse.json({ error: "Club not found" }, { status: 404 });
    }

    const config = await getClubMetaConfig(club.id, club.name, club.created_at);

    const { data: tables, error: tablesErr } = await supabaseAdmin
      .from("tables")
      .select("id, label, rate_per_min, status")
      .eq("club_id", club.id)
      .order("label", { ascending: true });

    if (tablesErr) {
      return NextResponse.json({ error: tablesErr.message }, { status: 500 });
    }

    const tableIds = (tables ?? []).map((t) => t.id);
    const { data: sessions } =
      tableIds.length > 0
        ? await supabaseAdmin
            .from("sessions")
            .select("*")
            .in("table_id", tableIds)
            .order("created_at", { ascending: false })
            .limit(400)
        : { data: [] };

    const sessionIds = (sessions ?? []).map((s) => s.id);
    const { data: auditLogs } =
      sessionIds.length > 0
        ? await supabaseAdmin
            .from("audit_logs")
            .select("session_id, action, reason, created_at")
            .in("session_id", sessionIds)
            .in("action", ["session_started", "session_paused", "session_resumed"])
            .order("created_at", { ascending: true })
        : { data: [] };

    const startLogMap = new Map<string, string>();
    const pauseLogsMap = new Map<
      string,
      Array<{ action: string; reason: string | null; created_at: string }>
    >();

    for (const log of auditLogs ?? []) {
      if (!log.session_id) continue;
      if (log.action === "session_started" && log.reason) {
        startLogMap.set(log.session_id, log.reason);
      } else if (
        log.action === "session_paused" ||
        log.action === "session_resumed"
      ) {
        const list = pauseLogsMap.get(log.session_id) ?? [];
        list.push(log);
        pauseLogsMap.set(log.session_id, list);
      }
    }

    const nowMs = Date.now();
    const activeByTable = new Map<
      string,
      {
        id: string;
        started_at: string;
        stopped_at: string | null;
        status: string;
        player_name: string | null;
        player_count: number;
        is_paused: boolean;
        pause_reason: string | null;
        total_paused_sec: number;
        live_amount: number;
      }
    >();

    const leaderMap = new Map<
      string,
      {
        key: string;
        name: string;
        frames: number;
        totalMinutes: number;
        totalSpent: number;
        lastPlayedAt: string;
      }
    >();

    for (const s of sessions ?? []) {
      const raw = s as Record<string, unknown>;
      const parsed = parsePlayerAuditReason(startLogMap.get(s.id));
      const playerName =
        (typeof raw.player_name === "string" ? raw.player_name : null) ??
        parsed.playerName;
      const playerPhone =
        (typeof raw.player_phone === "string" ? raw.player_phone : null) ??
        parsed.playerPhone;
      const playerCount = parsed.playerCount;
      const pauseState = computeSessionPauseState(
        pauseLogsMap.get(s.id) ?? [],
        nowMs
      );

      const isOpen = s.status === "running" || s.status === "stop_requested";
      if (isOpen && !activeByTable.has(s.table_id)) {
        const tbl = (tables ?? []).find((t) => t.id === s.table_id);
        const endMs = s.stopped_at ? new Date(s.stopped_at).getTime() : nowMs;
        const rawSec = Math.max(
          0,
          Math.floor((endMs - new Date(s.started_at).getTime()) / 1000)
        );
        const activeSec = Math.max(0, rawSec - pauseState.totalPausedSec);
        const rules = getEffectiveTablePricing(config, s.table_id);
        const bill = calculateHourlyBill(
          activeSec,
          Number(tbl?.rate_per_min ?? 0),
          { rules, playerCount, startedAt: s.started_at }
        );
        activeByTable.set(s.table_id, {
          id: s.id,
          started_at: s.started_at,
          stopped_at: s.stopped_at,
          status: s.status,
          player_name: playerName,
          player_count: playerCount,
          is_paused: pauseState.isPaused,
          pause_reason: pauseState.lastPauseReason,
          total_paused_sec: pauseState.totalPausedSec,
          live_amount:
            s.amount_due != null ? Number(s.amount_due) : bill.amountDue,
        });
      }

      if (s.status === "paid" && playerName) {
        const endMs = s.stopped_at ? new Date(s.stopped_at).getTime() : nowMs;
        const activeSec = Math.max(
          60,
          Math.floor((endMs - new Date(s.started_at).getTime()) / 1000) -
            pauseState.totalPausedSec
        );
        const mins = Math.max(1, Math.round(activeSec / 60));
        const key = playerPhone
          ? `phone:${playerPhone.replace(/\D/g, "")}`
          : `name:${playerName.toLowerCase()}`;
        const existing = leaderMap.get(key);
        const spent = Number(s.amount_due ?? 0);
        if (!existing) {
          leaderMap.set(key, {
            key,
            name: playerName,
            frames: 1,
            totalMinutes: mins,
            totalSpent: Number(spent.toFixed(2)),
            lastPlayedAt: s.started_at,
          });
        } else {
          existing.frames += 1;
          existing.totalMinutes += mins;
          existing.totalSpent = Number((existing.totalSpent + spent).toFixed(2));
          if (
            new Date(s.started_at).getTime() >
            new Date(existing.lastPlayedAt).getTime()
          ) {
            existing.lastPlayedAt = s.started_at;
          }
        }
      }
    }

    const leaderboard = Array.from(leaderMap.values())
      .sort(
        (a, b) =>
          b.frames - a.frames ||
          b.totalMinutes - a.totalMinutes ||
          b.totalSpent - a.totalSpent
      )
      .slice(0, 25);

    const boardTables = (tables ?? []).map((t) => ({
      ...t,
      pricing: getEffectiveTablePricing(config, t.id),
      activeSession: activeByTable.get(t.id) ?? null,
    }));

    return NextResponse.json({
      club: {
        id: club.id,
        name: club.name,
        slug: config.slug,
      },
      subscription: config.subscription,
      tables: boardTables,
      leaderboard,
      serverNow: new Date(nowMs).toISOString(),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
