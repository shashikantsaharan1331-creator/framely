"use client";

import { Lock, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";

export type PublicTableItem = {
  id: string;
  label: string;
  rate_per_min: number;
  status: "idle" | "running" | "stop_requested" | string;
  clubs?: { name?: string } | Array<{ name?: string }> | null;
};

const BALL_GRADIENTS = [
  "from-rose-400 via-red-600 to-red-950 text-red-950",
  "from-amber-300 via-yellow-500 to-amber-900 text-amber-950",
  "from-emerald-400 via-emerald-600 to-emerald-950 text-emerald-950",
  "from-amber-600 via-amber-800 to-stone-950 text-amber-950",
  "from-sky-400 via-blue-600 to-blue-950 text-blue-950",
  "from-pink-400 via-pink-600 to-rose-950 text-pink-950",
];

type Props = {
  tables: PublicTableItem[];
  loading?: boolean;
  error?: string;
  currentTableId?: string;
  onSelectTable: (table: PublicTableItem) => void;
};

export function TableSelectorList({
  tables,
  loading,
  error,
  currentTableId,
  onSelectTable,
}: Props) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2.5 py-10 text-sm text-zinc-300">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
        Loading tables…
      </div>
    );
  }

  if (error) {
    return (
      <div className="liquid-glass-subtle rounded-2xl border-rose-400/30 bg-rose-500/15 px-4 py-3 text-center text-xs text-rose-200">
        {error}
      </div>
    );
  }

  if (tables.length === 0) {
    return (
      <div className="liquid-glass-subtle rounded-2xl px-4 py-8 text-center text-xs text-zinc-400">
        No tables configured yet.
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {tables.map((t, idx) => {
        const isCurrent = t.id === currentTableId;
        const isIdle = t.status === "idle";
        const isOccupied = !isIdle;
        const isDisabled = isOccupied || isCurrent;
        const ballStyle = BALL_GRADIENTS[idx % BALL_GRADIENTS.length];
        const clubName = Array.isArray(t.clubs)
          ? t.clubs[0]?.name
          : t.clubs?.name;

        return (
          <button
            key={t.id}
            type="button"
            disabled={isDisabled}
            aria-disabled={isDisabled}
            onClick={() => {
              if (!isDisabled) onSelectTable(t);
            }}
            style={{ animationDelay: `${idx * 65}ms` }}
            className={`animate-card-stagger group relative flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all duration-300 ${
              isCurrent
                ? "liquid-glass-subtle border-[#f3d59b]/45 bg-emerald-500/10 cursor-default"
                : isOccupied
                ? "liquid-glass-subtle border-white/8 bg-white/[0.02] opacity-65 cursor-not-allowed"
                : "luxury-vault glass-shimmer border-[#f3d59b]/30 hover:-translate-y-0.5 hover:border-[#f3d59b]/60 active:scale-[0.985] cursor-pointer"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {/* Snooker Ball Number Badge */}
              <span
                className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-gradient-to-br shadow-md ${ballStyle} ${
                  isOccupied && !isCurrent ? "grayscale-[45%]" : ""
                }`}
                aria-hidden="true"
              >
                <span className="h-4 w-4 rounded-full bg-white/90 text-[10px] font-black leading-4 text-center shadow-inner">
                  {idx + 1}
                </span>
                <span className="pointer-events-none absolute top-1 left-1.5 h-2 w-3 rounded-full bg-white/40 blur-[1px]" />
              </span>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-white">
                    {t.label}
                  </span>
                  {isCurrent && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      Current
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  {clubName ? `${clubName} · ` : ""}₹
                  {Number(t.rate_per_min).toFixed(2)}/hr
                </p>
              </div>
            </div>

            {/* Availability / Lock Status */}
            <div className="flex shrink-0 items-center gap-2">
              {isOccupied ? (
                <span className="liquid-pill inline-flex items-center gap-1.5 rounded-full border-amber-400/25 bg-amber-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                  <Lock className="h-3 w-3" />
                  {t.status === "stop_requested" ? "Settling" : "In Use"}
                </span>
              ) : isCurrent ? (
                <span className="liquid-pill inline-flex items-center gap-1.5 rounded-full border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
                  Ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-200 transition-colors group-hover:bg-emerald-500/30">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  Available
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
