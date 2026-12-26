import { supabaseAdmin } from "@/lib/supabase-admin";
import { calculateHourlyBill } from "@/lib/billing";
import { getClubMetaConfig, getEffectiveTablePricing } from "@/lib/club-config";
import { computeSessionPauseState } from "@/lib/pause-state";
import { parsePlayerAuditReason } from "@/lib/player-info";

export async function computeFinalSessionBill({
  sessionId,
  tableId,
  clubId,
  startedAt,
  hourlyRate,
  endTime,
}: {
  sessionId: string;
  tableId: string;
  clubId: string;
  startedAt: string;
  hourlyRate: number;
  endTime: Date;
}) {
  const { data: logs } = await supabaseAdmin
    .from("audit_logs")
    .select("action, reason, created_at")
    .eq("session_id", sessionId)
    .in("action", ["session_started", "session_paused", "session_resumed"])
    .order("created_at", { ascending: true });

  const startLog = (logs ?? []).find((l) => l.action === "session_started");
  const { playerCount } = parsePlayerAuditReason(startLog?.reason);
  const pauseState = computeSessionPauseState(logs ?? [], endTime.getTime());

  const { data: club } = await supabaseAdmin
    .from("clubs")
    .select("id, name, created_at")
    .eq("id", clubId)
    .maybeSingle();

  const rules = club
    ? getEffectiveTablePricing(
        await getClubMetaConfig(club.id, club.name, club.created_at),
        tableId
      )
    : undefined;

  const rawElapsedSec = Math.max(
    0,
    Math.floor((endTime.getTime() - new Date(startedAt).getTime()) / 1000)
  );
  const activeElapsedSec = Math.max(0, rawElapsedSec - pauseState.totalPausedSec);

  const bill = calculateHourlyBill(activeElapsedSec, hourlyRate, {
    rules,
    playerCount,
    startedAt,
  });

  return {
    ...bill,
    totalPausedSec: pauseState.totalPausedSec,
    playerCount,
  };
}
