"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Crown, Trophy, Radio, Flame, Clock } from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";

type LeaderEntry = {
  key: string;
  name: string;
  frames: number;
  totalMinutes: number;
  totalSpent: number;
  lastPlayedAt: string;
};

type BoardResponse = {
  club: { id: string; name: string; slug: string };
  tables: Array<{
    id: string;
    label: string;
    status: string;
    activeSession: {
      player_name: string | null;
      is_paused: boolean;
    } | null;
  }>;
  leaderboard: LeaderEntry[];
};

export function LeaderboardView({ clubKey }: { clubKey?: string }) {
  const [data, setData] = useState<BoardResponse | null>(null);
  const [error, setError] = useState("");

  const loadBoard = useCallback(async () => {
    try {
      const key = clubKey || "default";
      const { ok, data: res } = await fetchJson<BoardResponse>(
        `/api/clubs/${encodeURIComponent(key)}/board`,
        { cache: "no-store" }
      );
      if (!ok) {
        setError(res.error || "Failed to load leaderboard");
        return;
      }
      setData(res);
      setError("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load leaderboard");
    }
  }, [clubKey]);

  useEffect(() => {
    const init = setTimeout(() => void loadBoard(), 0);
    const poll = setInterval(() => void loadBoard(), 10000);
    return () => {
      clearTimeout(init);
      clearInterval(poll);
    };
  }, [loadBoard]);

  const lobbyHref = clubKey ? `/c/${clubKey}/t` : "/t";
  const leaders = data?.leaderboard ?? [];
  const activePlayers = (data?.tables ?? []).filter(
    (t) => t.activeSession?.player_name
  );

  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-hidden px-4 py-7 text-white sm:px-6">
      <div className="relative mx-auto max-w-2xl space-y-5 animate-fade-up">
        <header className="luxury-vault rounded-[1.75rem] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <Link
              href={lobbyHref}
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Tables
            </Link>
            <span className="brass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-[#f8e6bd]">
              <Radio className="h-3 w-3 animate-pulse text-emerald-400" />
              Live Standings
            </span>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#f3d59b]">
              <Crown className="h-3 w-3 text-[#d4af37]" />
              {data?.club?.name || "Snooker Club"}
            </p>
            <h1 className="font-luxury text-2xl font-semibold tracking-wide text-white sm:text-3xl">
              Club Live Leaderboard
            </h1>
          </div>
        </header>

        {activePlayers.length > 0 && (
          <section className="liquid-glass-subtle rounded-2xl border-emerald-400/25 p-4 space-y-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              <Flame className="h-3.5 w-3.5" />
              On the Baize Right Now
            </p>
            <div className="flex flex-wrap gap-2">
              {activePlayers.map((t) => (
                <span
                  key={t.id}
                  className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs text-zinc-100"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                  <span className="font-semibold">{t.activeSession?.player_name}</span>
                  <span className="text-zinc-400">· {t.label}</span>
                </span>
              ))}
            </div>
          </section>
        )}

        {error && (
          <p className="rounded-2xl border border-rose-400/30 bg-rose-500/15 px-4 py-3 text-center text-xs text-rose-200">
            {error}
          </p>
        )}

        <section className="luxury-vault rounded-[2rem] p-5 space-y-3">
          {leaders.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-400">
              No completed frames with player check-ins yet. Break a frame to claim #1!
            </p>
          ) : (
            leaders.map((p, idx) => {
              const rank = idx + 1;
              const isTop3 = rank <= 3;
              return (
                <div
                  key={p.key}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className={`animate-card-stagger flex items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
                    rank === 1
                      ? "brass-pill border-[#d4af37]/50"
                      : isTop3
                      ? "liquid-glass-subtle border-[#f3d59b]/25"
                      : "liquid-glass-subtle"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                        rank === 1
                          ? "bg-gradient-to-br from-amber-300 to-amber-600 text-zinc-950"
                          : rank === 2
                          ? "bg-gradient-to-br from-zinc-200 to-zinc-400 text-zinc-950"
                          : rank === 3
                          ? "bg-gradient-to-br from-amber-600 to-amber-900 text-amber-100"
                          : "bg-white/10 text-zinc-300"
                      }`}
                    >
                      {rank === 1 ? <Trophy className="h-4 w-4" /> : `#${rank}`}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">
                        {p.name}
                      </p>
                      <p className="flex items-center gap-2 text-[11px] text-zinc-400">
                        <span>
                          {p.frames} {p.frames === 1 ? "frame" : "frames"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {p.totalMinutes} min
                        </span>
                      </p>
                    </div>
                  </div>

                  <span className="font-mono text-sm font-bold text-[#f3d59b] tabular-nums">
                    ₹{p.totalSpent.toFixed(0)}
                  </span>
                </div>
              );
            })
          )}
        </section>
      </div>
    </main>
  );
}
