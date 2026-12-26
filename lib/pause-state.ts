export type PauseLogEntry = {
  action: string;
  reason: string | null;
  created_at: string;
};

export type SessionPauseState = {
  isPaused: boolean;
  pausedAt: string | null;
  totalPausedSec: number;
  lastPauseReason: string | null;
  pauseRequested: boolean;
  pauseRequestReason: string | null;
};

export function computeSessionPauseState(
  logs: PauseLogEntry[],
  nowMs: number
): SessionPauseState {
  const relevant = [...logs]
    .filter(
      (l) =>
        l.action === "session_paused" ||
        l.action === "session_resumed" ||
        l.action === "pause_requested" ||
        l.action === "pause_rejected"
    )
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

  let totalPausedMs = 0;
  let activePauseStartMs: number | null = null;
  let activePauseIso: string | null = null;
  let lastPauseReason: string | null = null;
  let pauseRequested = false;
  let pauseRequestReason: string | null = null;

  for (const log of relevant) {
    const ts = new Date(log.created_at).getTime();
    if (log.action === "pause_requested") {
      if (activePauseStartMs === null) {
        pauseRequested = true;
        pauseRequestReason = log.reason || "Break requested";
      }
    } else if (log.action === "pause_rejected") {
      pauseRequested = false;
      pauseRequestReason = null;
    } else if (log.action === "session_paused") {
      pauseRequested = false;
      pauseRequestReason = null;
      if (activePauseStartMs === null) {
        activePauseStartMs = ts;
        activePauseIso = log.created_at;
      }
      if (log.reason) lastPauseReason = log.reason;
    } else if (log.action === "session_resumed") {
      pauseRequested = false;
      pauseRequestReason = null;
      if (activePauseStartMs !== null) {
        totalPausedMs += Math.max(0, ts - activePauseStartMs);
        activePauseStartMs = null;
        activePauseIso = null;
      }
    }
  }

  if (activePauseStartMs !== null) {
    totalPausedMs += Math.max(0, nowMs - activePauseStartMs);
  }

  return {
    isPaused: activePauseStartMs !== null,
    pausedAt: activePauseIso,
    totalPausedSec: Math.floor(totalPausedMs / 1000),
    lastPauseReason,
    pauseRequested,
    pauseRequestReason,
  };
}
