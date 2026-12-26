"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Crown, Radio, ShieldAlert, Trophy } from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";
import {
  TableSelectorList,
  type PublicTableItem,
} from "@/components/table-selector-list";

export function PlayerLobbyView({ clubKey }: { clubKey?: string }) {
  const router = useRouter();
  const [clubName, setClubName] = useState("Player Table Lounge");
  const [tables, setTables] = useState<PublicTableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTables = useCallback(
    async (isInitial = false) => {
      try {
        const q = clubKey ? `?clubKey=${encodeURIComponent(clubKey)}` : "";
        const { ok, data } = await fetchJson<{
          club?: { name: string } | null;
          tables?: PublicTableItem[];
        }>(`/api/tables${q}`, { cache: "no-store" });
        if (!ok) throw new Error(data.error || "Failed to load tables");
        if (data.club?.name) setClubName(data.club.name);
        setTables(data.tables ?? []);
        setError("");
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "Could not load tables");
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [clubKey]
  );

  useEffect(() => {
    const init = setTimeout(() => void loadTables(true), 0);
    const poll = setInterval(() => void loadTables(false), 4000);
    return () => {
      clearTimeout(init);
      clearInterval(poll);
    };
  }, [loadTables]);

  const availableCount = tables.filter((t) => t.status === "idle").length;
  const leaderboardHref = clubKey
    ? `/c/${clubKey}/leaderboard`
    : "/leaderboard";

  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-hidden px-4 py-7 text-white sm:px-6">
      <div className="relative mx-auto max-w-md space-y-5 animate-fade-up">
        <header className="luxury-vault rounded-[1.75rem] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#f3d59b]">
              <Crown className="h-3 w-3 text-[#d4af37]" />
              {clubName}
            </span>
            <div className="flex items-center gap-2">
              <Link
                href={leaderboardHref}
                className="liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#f3d59b]"
              >
                <Trophy className="h-3 w-3 text-[#d4af37]" />
                Ranks
              </Link>
              <span className="brass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-[#f8e6bd]">
                <Radio className="h-3 w-3 animate-pulse text-emerald-400" />
                {availableCount} Free
              </span>
            </div>
          </div>

          <h1 className="font-luxury text-2xl font-semibold tracking-wide text-white">
            Choose Your Table
          </h1>
        </header>

        <div className="liquid-glass-subtle flex items-center gap-2 rounded-2xl border-[#f3d59b]/15 px-4 py-2.5 text-xs text-zinc-300">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[#f3d59b]" />
          <span>
            Active tables are locked automatically so players cannot disturb an ongoing frame.
          </span>
        </div>

        <TableSelectorList
          tables={tables}
          loading={loading}
          error={error}
          onSelectTable={(selected) => router.push(`/t/${selected.id}`)}
        />
      </div>
    </main>
  );
}
