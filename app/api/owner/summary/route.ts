import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { parsePlayerAuditReason } from "@/lib/player-info";
import {
  getClubMetaConfig,
  getEffectiveTablePricing,
  resolveClub,
} from "@/lib/club-config";
import { computeSessionPauseState } from "@/lib/pause-state";
import { getClubShiftData } from "@/lib/shift";
import { getPlatformSettings, listSupportTickets } from "@/lib/security";

type RangeMode = "today" | "7d" | "30d" | "all";

function getWindowStart(
  range: RangeMode,
  dateParam: string | null,
  tzOffsetMin: number
): string | null {
  if (range === "all") return null;

  if (range === "7d" || range === "30d") {
    const daysBack = range === "30d" ? 29 : 6;
    const nowLocalMs = Date.now() - tzOffsetMin * 60_000;
    const d = new Date(nowLocalMs);
    const startUtcMs =
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysBack, 0, 0, 0, 0) +
      tzOffsetMin * 60_000;
    return new Date(startUtcMs).toISOString();
  }

  if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    const [y, m, day] = dateParam.split("-").map(Number);
    const utcMs = Date.UTC(y, m - 1, day, 0, 0, 0, 0) + tzOffsetMin * 60_000;
    return new Date(utcMs).toISOString();
  }

  const nowLocalMs = Date.now() - tzOffsetMin * 60_000;
  const d = new Date(nowLocalMs);
  const startUtcMs =
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0) +
    tzOffsetMin * 60_000;
  return new Date(startUtcMs).toISOString();
}

function getWindowEnd(
  range: RangeMode,
  dateParam: string | null,
  tzOffsetMin: number
): string | null {
  if (range !== "today" || !dateParam || !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    return null;
  }
  const [y, m, day] = dateParam.split("-").map(Number);
  const utcMs = Date.UTC(y, m - 1, day, 23, 59, 59, 999) + tzOffsetMin * 60_000;
  return new Date(utcMs).toISOString();
}

export async function GET(req: NextRequest) {
  try {
    const clubKey = req.nextUrl.searchParams.get("clubKey");
    const club = await resolveClub(clubKey);
    if (!club) {
      return NextResponse.json({ error: "Club not found" }, { status: 404 });
    }

    const auth = await verifyClubStaffOrOwnerPin(req, club.id, true);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error || "Invalid Owner PIN" },
        { status: auth.locked ? 429 : 401 }
      );
    }

    const rawRange = req.nextUrl.searchParams.get("range");
    const range: RangeMode =
      rawRange === "7d" || rawRange === "30d" || rawRange === "all"
        ? rawRange
        : "today";
    const dateParam = req.nextUrl.searchParams.get("date");
    const rawTz = Number(req.nextUrl.searchParams.get("tzOffset"));
    const tzOffsetMin =
      Number.isFinite(rawTz) && Math.abs(rawTz) <= 840 ? rawTz : 0;

    const windowStart = getWindowStart(range, dateParam, tzOffsetMin);
    const windowEnd = getWindowEnd(range, dateParam, tzOffsetMin);

    const config = await getClubMetaConfig(club.id, club.name, club.created_at);

    const { data: tables, error: tablesErr } = await supabaseAdmin
      .from("tables")
      .select("id, club_id, label, rate_per_min, status")
      .eq("club_id", club.id)
      .order("label", { ascending: true });

    if (tablesErr) {
      return NextResponse.json({ error: tablesErr.message }, { status: 500 });
    }

    const tableIds = (tables ?? []).map((t) => t.id);

    const { data: openSessions } =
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
        : { data: [] };

    let sessions: Array<Record<string, unknown> & {
      id: string;
      table_id: string;
      started_at: string;
      stopped_at: string | null;
      amount_due: number | null;
      payment_method: string | null;
      status: string;
      created_at: string;
    }> = [];

    if (tableIds.length > 0) {
      let sessionsQuery = supabaseAdmin
        .from("sessions")
        .select("*")
        .in("table_id", tableIds)
        .order("created_at", { ascending: false })
        .limit(2000);

      if (windowStart) sessionsQuery = sessionsQuery.gte("created_at", windowStart);
      if (windowEnd) sessionsQuery = sessionsQuery.lte("created_at", windowEnd);

      const { data: sData, error: sessionsErr } = await sessionsQuery;
      if (sessionsErr) {
        return NextResponse.json({ error: sessionsErr.message }, { status: 500 });
      }
      sessions = (sData ?? []) as typeof sessions;
    }

    const allSessionIds = Array.from(
      new Set([
        ...sessions.map((s) => s.id),
        ...(openSessions ?? []).map((s) => s.id),
      ])
    );

    const { data: sessionLogs } =
      allSessionIds.length > 0
        ? await supabaseAdmin
            .from("audit_logs")
            .select("id, session_id, action, reason, created_at")
            .in("session_id", allSessionIds)
            .order("created_at", { ascending: true })
        : { data: [] };

    let logsQuery = supabaseAdmin
      .from("audit_logs")
      .select("id, session_id, action, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(200);

    if (windowStart) logsQuery = logsQuery.gte("created_at", windowStart);
    if (windowEnd) logsQuery = logsQuery.lte("created_at", windowEnd);

    const { data: rawWindowLogs, error: logsErr } = await logsQuery;
    if (logsErr) {
      return NextResponse.json({ error: logsErr.message }, { status: 500 });
    }

    // Filter audit logs to this club's sessions (or club config logs for this club)
    const clubSessionIdSet = new Set(allSessionIds);
    const auditLogs = (rawWindowLogs ?? []).filter((log) => {
      if (log.session_id) return clubSessionIdSet.has(log.session_id);
      if (log.reason) {
        try {
          const parsed = JSON.parse(log.reason) as { clubId?: string };
          return parsed.clubId === club.id;
        } catch {
          return false;
        }
      }
      return false;
    });

    const tableMap = new Map((tables ?? []).map((t) => [t.id, t]));
    const sessionMap = new Map(sessions.map((s) => [s.id, s]));

    const playerBySession = new Map<
      string,
      { playerName: string | null; playerPhone: string | null; playerCount: number }
    >();
    const pauseLogsBySession = new Map<
      string,
      Array<{ action: string; reason: string | null; created_at: string }>
    >();

    for (const log of sessionLogs ?? []) {
      if (!log.session_id) continue;
      if (log.action === "session_started") {
        playerBySession.set(log.session_id, parsePlayerAuditReason(log.reason));
      } else if (
        log.action === "session_paused" ||
        log.action === "session_resumed"
      ) {
        const list = pauseLogsBySession.get(log.session_id) ?? [];
        list.push(log);
        pauseLogsBySession.set(log.session_id, list);
      }
    }

    const nowMs = Date.now();
    const openByTable = new Map<
      string,
      {
        id: string;
        started_at: string;
        stopped_at: string | null;
        status: string;
        amount_due: number | null;
        player_name: string | null;
        player_phone: string | null;
        player_count: number;
        is_paused: boolean;
        total_paused_sec: number;
        pause_reason: string | null;
      }
    >();
    for (const os of openSessions ?? []) {
      if (!openByTable.has(os.table_id)) {
        const p = playerBySession.get(os.id);
        const pauseState = computeSessionPauseState(
          pauseLogsBySession.get(os.id) ?? [],
          nowMs
        );
        const raw = os as Record<string, unknown>;
        const rowName =
          typeof raw.player_name === "string" ? raw.player_name : null;
        const rowPhone =
          typeof raw.player_phone === "string" ? raw.player_phone : null;
        openByTable.set(os.table_id, {
          id: os.id,
          started_at: os.started_at,
          stopped_at: os.stopped_at,
          status: os.status,
          amount_due: os.amount_due,
          player_name: rowName ?? p?.playerName ?? null,
          player_phone: rowPhone ?? p?.playerPhone ?? null,
          player_count: p?.playerCount ?? 2,
          is_paused: pauseState.isPaused,
          total_paused_sec: pauseState.totalPausedSec,
          pause_reason: pauseState.lastPauseReason,
        });
      }
    }

    let cashTotal = 0;
    let cashCount = 0;
    let upiTotal = 0;
    let upiCount = 0;
    let cancelledCount = 0;
    let openCount = 0;

    const breakdownMap = new Map<
      string,
      {
        tableId: string;
        label: string;
        rate_per_min: number;
        status: string;
        pricing: ReturnType<typeof getEffectiveTablePricing>;
        cashTotal: number;
        upiTotal: number;
        totalRevenue: number;
        paidCount: number;
        cancelledCount: number;
        activeSession: ReturnType<typeof openByTable.get> | null;
      }
    >();

    for (const t of tables ?? []) {
      breakdownMap.set(t.id, {
        tableId: t.id,
        label: t.label,
        rate_per_min: Number(t.rate_per_min),
        status: t.status,
        pricing: getEffectiveTablePricing(config, t.id),
        cashTotal: 0,
        upiTotal: 0,
        totalRevenue: 0,
        paidCount: 0,
        cancelledCount: 0,
        activeSession: openByTable.get(t.id) ?? null,
      });
    }

    const enrichedSessions = sessions.map((s) => {
      const tbl = tableMap.get(s.table_id);
      const amt = Number(s.amount_due ?? 0);
      const row = breakdownMap.get(s.table_id);

      if (s.status === "paid") {
        if (s.payment_method === "cash") {
          cashTotal += amt;
          cashCount += 1;
          if (row) row.cashTotal += amt;
        } else if (s.payment_method === "upi") {
          upiTotal += amt;
          upiCount += 1;
          if (row) row.upiTotal += amt;
        }
        if (row) {
          row.totalRevenue += amt;
          row.paidCount += 1;
        }
      } else if (s.status === "cancelled") {
        cancelledCount += 1;
        if (row) row.cancelledCount += 1;
      } else {
        openCount += 1;
      }

      const player = playerBySession.get(s.id);
      const pauseState = computeSessionPauseState(
        pauseLogsBySession.get(s.id) ?? [],
        nowMs
      );
      const rowName =
        typeof s.player_name === "string" ? s.player_name : null;
      const rowPhone =
        typeof s.player_phone === "string" ? s.player_phone : null;
      return {
        ...s,
        table_label: tbl?.label ?? "Unknown Table",
        player_name: rowName ?? player?.playerName ?? null,
        player_phone: rowPhone ?? player?.playerPhone ?? null,
        player_count: player?.playerCount ?? 2,
        is_paused: pauseState.isPaused,
        total_paused_sec: pauseState.totalPausedSec,
      };
    });

    const contactsMap = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string | null;
        visits: number;
        totalSpent: number;
        lastVisitAt: string;
      }
    >();

    for (const s of enrichedSessions) {
      if (!s.player_name && !s.player_phone) continue;
      const cleanName = s.player_name?.trim() || "Player";
      const cleanPhone = s.player_phone?.trim() || null;
      const key = cleanPhone
        ? `phone:${cleanPhone.replace(/\D/g, "")}`
        : `name:${cleanName.toLowerCase()}`;
      const spent = s.status === "paid" ? Number(s.amount_due ?? 0) : 0;

      const existing = contactsMap.get(key);
      if (!existing) {
        contactsMap.set(key, {
          key,
          name: cleanName,
          phone: cleanPhone,
          visits: 1,
          totalSpent: Number(spent.toFixed(2)),
          lastVisitAt: s.started_at,
        });
      } else {
        existing.visits += 1;
        existing.totalSpent = Number((existing.totalSpent + spent).toFixed(2));
        if (cleanName && existing.name === "Player") existing.name = cleanName;
        if (
          new Date(s.started_at).getTime() >
          new Date(existing.lastVisitAt).getTime()
        ) {
          existing.lastVisitAt = s.started_at;
        }
      }
    }

    const contacts = Array.from(contactsMap.values()).sort(
      (a, b) =>
        new Date(b.lastVisitAt).getTime() - new Date(a.lastVisitAt).getTime()
    );

    const enrichedLogs = auditLogs.map((log) => {
      const sess = log.session_id ? sessionMap.get(log.session_id) : undefined;
      const tbl = sess ? tableMap.get(sess.table_id) : undefined;
      return {
        ...log,
        table_label: tbl?.label ?? null,
      };
    });

    const [shiftData, platformSettings, supportTickets] = await Promise.all([
      getClubShiftData(club.id, club.created_at),
      getPlatformSettings(),
      listSupportTickets(club.id),
    ]);

    return NextResponse.json({
      clubName: club.name,
      club: {
        id: club.id,
        name: club.name,
        upi_id: club.upi_id,
        slug: config.slug,
      },
      ownerProfile: {
        ownerName: config.ownerContact?.ownerName ?? null,
        email: config.ownerContact?.email ?? null,
        phone: config.ownerContact?.phone ?? null,
        hasPassword: Boolean(config.ownerContact?.passwordHash),
        createdAt: club.created_at,
      },
      supportContact: {
        whatsapp: platformSettings.supportWhatsapp,
        email: platformSettings.supportEmail,
      },
      supportTickets,
      pricing: config.pricing,
      subscription: config.subscription,
      shifts: shiftData,
      summary: {
        cashTotal: Number(cashTotal.toFixed(2)),
        cashCount,
        upiTotal: Number(upiTotal.toFixed(2)),
        upiCount,
        totalRevenue: Number((cashTotal + upiTotal).toFixed(2)),
        paidCount: cashCount + upiCount,
        cancelledCount,
        openCount,
        auditCount: enrichedLogs.length,
      },
      tableBreakdown: Array.from(breakdownMap.values()),
      sessions: enrichedSessions,
      contacts,
      auditLogs: enrichedLogs,
      serverNow: new Date(nowMs).toISOString(),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
