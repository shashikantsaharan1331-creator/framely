"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Crown, Radio, Trophy, Clock, PauseCircle, User } from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";

type BoardTable = {
  id: string;
  label: string;
  rate_per_min: number;
  status: string;
  activeSession: {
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
  } | null;
};

type BoardResponse = {
  club: { id: string; name: string; slug: string };
  tables: BoardTable[];
  leaderboard: Array<{
    key: string;
    name: string;
    frames: number;
    totalMinutes: number;
  }>;
  serverNow: string;
};

function formatHMS(
  startedAt: string,
  nowMs: number,
  stoppedAt: string | null,
  pausedSec: number
) {
  if (!stoppedAt && !nowMs) return "00:00:00";
  const endMs = stoppedAt ? new Date(stoppedAt).getTime() : nowMs;
  const sec = Math.max(
    0,
    Math.floor((endMs - new Date(startedAt).getTime()) / 1000) - pausedSec
  );
  const h = String(Math.floor(sec / 3600)).padStart(2, "0");
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function TvLobbyView({ clubKey }: { clubKey?: string }) {
  const [data, setData] = useState<BoardResponse | null>(null);
  const [nowMs, setNowMs] = useState(0);
  const [offsetMs, setOffsetMs] = useState(0);
  const [origin, setOrigin] = useState("");

  const loadBoard = useCallback(async () => {
    try {
      const key = clubKey || "default";
      const { ok, data: res } = await fetchJson<BoardResponse>(
        `/api/clubs/${encodeURIComponent(key)}/board`,
        { cache: "no-store" }
      );
      if (!ok) return;
      setData(res);
      if (res.serverNow) {
        setOffsetMs(new Date(res.serverNow).getTime() - Date.now());
      }
    } catch {
      // keep existing state on transient poll blip
    }
  }, [clubKey]);

  useEffect(() => {
    const init = setTimeout(() => {
      setNowMs(Date.now());
      setOrigin(window.location.origin);
      void loadBoard();
    }, 0);
    const poll = setInterval(() => void loadBoard(), 4000);
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(init);
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [loadBoard]);

  const tables = data?.tables ?? [];
  const freeCount = tables.filter((t) => t.status === "idle").length;
  const syncedNow = nowMs ? nowMs + offsetMs : 0;
  const lobbyPath = clubKey ? `/c/${clubKey}/t` : "/t";
  const lobbyUrl = origin ? `${origin}${lobbyPath}` : lobbyPath;

  return (
    <main className="snooker-baize-bg min-h-screen px-6 py-6 text-white">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Widescreen TV Header */}
        <header className="luxury-vault flex flex-wrap items-center justify-between gap-4 rounded-3xl px-7 py-5">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#f3d59b]/50 bg-gradient-to-br from-rose-500 via-red-700 to-red-950 shadow-lg">
              <Crown className="h-5 w-5 text-[#f8e6bd]" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#f3d59b]">
                Live Club Floor
              </p>
              <h1 className="font-luxury text-3xl font-semibold tracking-wide sm:text-4xl">
                {data?.club?.name || "Framely Snooker Lounge"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="brass-pill rounded-2xl px-4 py-2 text-center">
              <p className="text-[10px] uppercase tracking-wider text-[#f3d59b]">
                Available
              </p>
              <p className="text-2xl font-extrabold text-emerald-300 tabular-nums">
                {freeCount} / {tables.length}
              </p>
            </div>
            <Link
              href={lobbyPath}
              className="liquid-pill inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
            >
              <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-400" />
              Live Wall
            </Link>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-4">
          {/* Tables Grid */}
          <section className="grid gap-4 sm:grid-cols-2 lg:col-span-3">
            {tables.map((t) => {
              const s = t.activeSession;
              const isPaused = Boolean(s?.is_paused);
              const isStopReq = t.status === "stop_requested";
              const isBusy = Boolean(s);

              return (
                <div
                  key={t.id}
                  className={`luxury-vault flex flex-col justify-between rounded-[2rem] p-6 transition-all ${
                    isPaused
                      ? "border-sky-400/50"
                      : isStopReq
                      ? "border-amber-400/55"
                      : isBusy
                      ? "border-emerald-400/45"
                      : "opacity-85"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-luxury text-2xl font-semibold text-white">
                        {t.label}
                      </h2>
                      <p className="text-xs text-[#f3d59b]">
                        ₹{Number(t.rate_per_min).toFixed(0)} / hr
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                        isPaused
                          ? "bg-sky-500/20 text-sky-200 border border-sky-400/40"
                          : isStopReq
                          ? "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                          : isBusy
                          ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                          : "bg-white/10 text-zinc-300"
                      }`}
                    >
                      {isPaused
                        ? "Paused"
                        : isStopReq
                        ? "Settling"
                        : isBusy
                        ? "In Play"
                        : "Available"}
                    </span>
                  </div>

                  <div className="my-5 flex items-baseline justify-between">
                    <span className="font-timer flex items-center gap-2 text-4xl font-light tracking-[0.03em] tabular-nums">
                      <Clock className="h-6 w-6 text-zinc-500" />
                      {s
                        ? formatHMS(
                            s.started_at,
                            syncedNow,
                            s.stopped_at,
                            s.total_paused_sec
                          )
                        : "00:00:00"}
                    </span>
                    {s && (
                      <span className="font-timer text-2xl font-medium text-[#f3d59b] tabular-nums">
                        ₹{s.live_amount.toFixed(0)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs text-zinc-300">
                    {s ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <User className="h-3.5 w-3.5 text-emerald-400" />
                          {s.player_name || "Walk-in Frame"} ({s.player_count}P)
                        </span>
                        {isPaused && (
                          <span className="inline-flex items-center gap-1 text-sky-300">
                            <PauseCircle className="h-3.5 w-3.5" />
                            {s.pause_reason}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-emerald-300 font-medium">
                        Ready for next break
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </section>

          {/* Right Sidebar: Top Players + Scan QR */}
          <aside className="space-y-4">
            <div className="luxury-vault rounded-[2rem] p-5 text-center space-y-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f3d59b]">
                Scan to Pick a Free Table
              </p>
              <div className="mx-auto inline-block rounded-2xl border-2 border-[#f3d59b]/45 bg-white p-3">
                <QRCodeSVG value={lobbyUrl} size={136} level="M" />
              </div>
              <p className="text-[11px] text-zinc-400">
                Powered by <span className="font-semibold text-white">Framely</span>
              </p>
            </div>

            <div className="luxury-vault rounded-[2rem] p-5 space-y-3">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f3d59b]">
                <Trophy className="h-4 w-4 text-[#d4af37]" />
                Top Club Players
              </h3>
              {(data?.leaderboard.length ?? 0) === 0 ? (
                <p className="text-xs text-zinc-400">No settled frames yet.</p>
              ) : (
                <div className="space-y-2">
                  {data?.leaderboard.slice(0, 5).map((p, idx) => (
                    <div
                      key={p.key}
                      className="liquid-glass-subtle flex items-center justify-between rounded-xl px-3 py-2 text-xs"
                    >
                      <span className="truncate font-semibold text-white">
                        #{idx + 1} {p.name}
                      </span>
                      <span className="text-zinc-400 tabular-nums">
                        {p.frames}F · {p.totalMinutes}m
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
