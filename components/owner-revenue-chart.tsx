"use client";

import { useMemo, useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";

export type ChartRangeMode = "today" | "7d" | "30d" | "all";

export type ChartSessionInput = {
  id: string;
  amount_due: number | null;
  payment_method: string | null;
  status: string;
  stopped_at: string | null;
  created_at: string;
};

type RevenueBucket = {
  key: string;
  shortLabel: string;
  fullLabel: string;
  cash: number;
  upi: number;
  gross: number;
  frames: number;
};

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDayShort(d: Date): string {
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function formatMonthShort(ymKey: string): string {
  const [y, m] = ymKey.split("-").map(Number);
  if (!y || !m) return ymKey;
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
  });
}

function formatHourSlot(slotIndex: number): { short: string; full: string } {
  const startH = slotIndex * 2;
  const endH = startH + 2;
  const fmt = (h: number) => {
    if (h === 0 || h === 24) return "12a";
    if (h === 12) return "12p";
    return h < 12 ? `${h}a` : `${h - 12}p`;
  };
  return {
    short: fmt(startH),
    full: `${fmt(startH)} – ${fmt(endH)}`,
  };
}

function buildBuckets(
  sessions: ChartSessionInput[],
  range: ChartRangeMode,
  selectedDate: string
): RevenueBucket[] {
  const paid = sessions.filter((s) => s.status === "paid");

  if (range === "today") {
    const slots: RevenueBucket[] = Array.from({ length: 12 }, (_, idx) => {
      const { short, full } = formatHourSlot(idx);
      return {
        key: `slot-${idx}`,
        shortLabel: short,
        fullLabel: `${selectedDate || "Today"} · ${full}`,
        cash: 0,
        upi: 0,
        gross: 0,
        frames: 0,
      };
    });

    for (const s of paid) {
      const ts = new Date(s.stopped_at || s.created_at);
      const slotIdx = Math.min(11, Math.max(0, Math.floor(ts.getHours() / 2)));
      const amt = Number(s.amount_due ?? 0);
      const b = slots[slotIdx];
      if (!b || !Number.isFinite(amt)) continue;
      if (s.payment_method === "cash") b.cash += amt;
      else if (s.payment_method === "upi") b.upi += amt;
      b.gross += amt;
      b.frames += 1;
    }

    return slots;
  }

  if (range === "7d" || range === "30d") {
    const days = range === "7d" ? 7 : 30;
    const now = new Date();
    const map = new Map<string, RevenueBucket>();
    const list: RevenueBucket[] = [];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = toLocalIsoDate(d);
      const isToday = i === 0;
      const shortLabel =
        range === "7d"
          ? isToday
            ? "Today"
            : d.toLocaleDateString("en-IN", { weekday: "short" })
          : String(d.getDate());
      const bucket: RevenueBucket = {
        key,
        shortLabel,
        fullLabel: isToday
          ? `Today (${formatDayShort(d)})`
          : d.toLocaleDateString("en-IN", {
              weekday: "short",
              day: "numeric",
              month: "short",
            }),
        cash: 0,
        upi: 0,
        gross: 0,
        frames: 0,
      };
      map.set(key, bucket);
      list.push(bucket);
    }

    for (const s of paid) {
      const key = toLocalIsoDate(new Date(s.stopped_at || s.created_at));
      const b = map.get(key);
      if (!b) continue;
      const amt = Number(s.amount_due ?? 0);
      if (!Number.isFinite(amt)) continue;
      if (s.payment_method === "cash") b.cash += amt;
      else if (s.payment_method === "upi") b.upi += amt;
      b.gross += amt;
      b.frames += 1;
    }

    return list;
  }

  // "all" -> Monthly gross buckets (up to last 12 active months)
  const monthMap = new Map<string, RevenueBucket>();
  for (const s of paid) {
    const d = new Date(s.stopped_at || s.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    let b = monthMap.get(key);
    if (!b) {
      const label = formatMonthShort(key);
      b = {
        key,
        shortLabel: label,
        fullLabel: d.toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric",
        }),
        cash: 0,
        upi: 0,
        gross: 0,
        frames: 0,
      };
      monthMap.set(key, b);
    }
    const amt = Number(s.amount_due ?? 0);
    if (!Number.isFinite(amt)) continue;
    if (s.payment_method === "cash") b.cash += amt;
    else if (s.payment_method === "upi") b.upi += amt;
    b.gross += amt;
    b.frames += 1;
  }

  const sorted = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([, v]) => v);

  if (sorted.length === 0) {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    return [
      {
        key,
        shortLabel: formatMonthShort(key),
        fullLabel: now.toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric",
        }),
        cash: 0,
        upi: 0,
        gross: 0,
        frames: 0,
      },
    ];
  }

  return sorted;
}

export function OwnerRevenueChart({
  sessions,
  range,
  selectedDate,
}: {
  sessions: ChartSessionInput[];
  range: ChartRangeMode;
  selectedDate: string;
}) {
  const buckets = useMemo(
    () => buildBuckets(sessions, range, selectedDate),
    [sessions, range, selectedDate]
  );

  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const maxGross = Math.max(
    1,
    ...buckets.map((b) => b.gross)
  );
  const totalGross = buckets.reduce((sum, b) => sum + b.gross, 0);
  const peakBucket = buckets.reduce(
    (best, b) => (b.gross > best.gross ? b : best),
    buckets[0]
  );

  const activeBucket =
    (selectedKey ? buckets.find((b) => b.key === selectedKey) : null) ||
    (peakBucket && peakBucket.gross > 0 ? peakBucket : buckets[buckets.length - 1]);

  const subtitle =
    range === "today"
      ? "Single Day · 2h time slots"
      : range === "7d"
      ? "Weekly · Daily gross (7 days)"
      : range === "30d"
      ? "Monthly · Daily gross (30 days)"
      : "All Time · Monthly gross";

  const showEveryNth = range === "30d" ? 5 : range === "today" ? 2 : 1;

  return (
    <section className="liquid-glass rounded-[1.75rem] border-[#f0c48d]/25 p-4 sm:rounded-3xl sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f0c48d]">
            <BarChart3 className="h-3.5 w-3.5" />
            Gross Collection Graph
          </p>
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="font-pricing text-lg font-semibold text-white sm:text-xl tabular-nums">
              ₹{totalGross.toFixed(2)}
            </h2>
            <span className="text-[11px] text-zinc-400">{subtitle}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Cash
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-sky-200">
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            UPI
          </span>
          {peakBucket && peakBucket.gross > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#f3d59b]/35 bg-[#d4af37]/15 px-2.5 py-1 text-[#f8e6bd]">
              <TrendingUp className="h-3 w-3 text-[#d4af37]" />
              Peak: ₹{peakBucket.gross.toFixed(0)}
            </span>
          )}
        </div>
      </div>

      {/* Selected / Peak Bucket Detail Bar */}
      {activeBucket && (
        <div className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs tabular-nums">
          <span className="font-semibold text-white">
            {activeBucket.fullLabel}
          </span>
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <span className="font-bold text-[#f8e6bd]">
              Gross: ₹{activeBucket.gross.toFixed(2)}
            </span>
            <span className="text-emerald-300">
              Cash: ₹{activeBucket.cash.toFixed(0)}
            </span>
            <span className="text-sky-300">
              UPI: ₹{activeBucket.upi.toFixed(0)}
            </span>
            <span className="text-zinc-400">
              {activeBucket.frames} {activeBucket.frames === 1 ? "frame" : "frames"}
            </span>
          </div>
        </div>
      )}

      {/* Responsive Interactive Bar Plot */}
      <div className="relative pt-2">
        <div className="pointer-events-none absolute inset-x-0 top-2 bottom-6 flex flex-col justify-between text-[9px] font-mono text-zinc-500">
          <div className="flex items-center gap-2">
            <span className="w-11 text-right tabular-nums">
              {totalGross > 0 ? `₹${Math.round(maxGross)}` : "₹0"}
            </span>
            <span className="h-px flex-1 border-t border-dashed border-white/10" />
          </div>
          <div className="flex items-center gap-2">
            <span className="w-11 text-right tabular-nums">
              {totalGross > 0 ? `₹${Math.round(maxGross / 2)}` : ""}
            </span>
            <span className="h-px flex-1 border-t border-dashed border-white/10" />
          </div>
          <div className="flex items-center gap-2">
            <span className="w-11 text-right tabular-nums">₹0</span>
            <span className="h-px flex-1 bg-white/15" />
          </div>
        </div>

        <div className="pl-12">
          <div
            className="flex h-40 items-end gap-1 sm:h-44 sm:gap-1.5"
            role="img"
            aria-label={`Gross revenue bar chart for ${subtitle}`}
          >
            {buckets.map((b, idx) => {
              const totalPct =
                totalGross > 0 ? Math.max(b.gross > 0 ? 6 : 2, (b.gross / maxGross) * 100) : 2;
              const upiPct = b.gross > 0 ? (b.upi / b.gross) * 100 : 0;
              const cashPct = b.gross > 0 ? 100 - upiPct : 0;
              const isSelected = activeBucket?.key === b.key;
              const showLabel =
                idx === 0 ||
                idx === buckets.length - 1 ||
                idx % showEveryNth === 0;

              return (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setSelectedKey(b.key)}
                  onMouseEnter={() => setSelectedKey(b.key)}
                  title={`${b.fullLabel}: Gross ₹${b.gross.toFixed(2)} (Cash ₹${b.cash.toFixed(0)} · UPI ₹${b.upi.toFixed(0)})`}
                  className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 focus:outline-none"
                >
                  <div className="relative flex h-full w-full items-end justify-center">
                    <div
                      style={{ height: `${totalPct}%` }}
                      className={`flex w-full max-w-[26px] flex-col overflow-hidden rounded-t-md transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        b.gross > 0
                          ? isSelected
                            ? "ring-1 ring-[#f3d59b]/80 brightness-110"
                            : "opacity-90 group-hover:opacity-100 group-hover:brightness-110"
                          : "bg-white/[0.06]"
                      }`}
                    >
                      {b.gross > 0 && upiPct > 0 && (
                        <div
                          style={{ height: `${upiPct}%` }}
                          className="w-full bg-gradient-to-b from-sky-300 to-sky-500"
                        />
                      )}
                      {b.gross > 0 && cashPct > 0 && (
                        <div
                          style={{ height: `${cashPct}%` }}
                          className="w-full bg-gradient-to-b from-emerald-300 to-emerald-500"
                        />
                      )}
                    </div>
                  </div>
                  <span
                    className={`h-4 text-[9px] leading-4 tabular-nums transition-colors ${
                      showLabel
                        ? isSelected
                          ? "font-semibold text-[#f8e6bd]"
                          : "text-zinc-400"
                        : "opacity-0"
                    }`}
                  >
                    {b.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
