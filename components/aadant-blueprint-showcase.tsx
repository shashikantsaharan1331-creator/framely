"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, RotateCw, Sparkles } from "lucide-react";

type TileState = "running" | "free" | "pay";

type DemoTile = {
  id: string;
  label: string;
  state: TileState;
  meta: string;
};

const INITIAL_TILES: DemoTile[] = [
  { id: "T1", label: "T1", state: "running", meta: "0:42 · ₹420" },
  { id: "T2", label: "T2", state: "running", meta: "Frame 3" },
  { id: "T3", label: "T3", state: "free", meta: "Free" },
  { id: "T4", label: "T4", state: "pay", meta: "Pay ₹200" },
  { id: "T5", label: "T5", state: "free", meta: "Free" },
  { id: "T6", label: "T6", state: "pay", meta: "Pay ₹360" },
];

const LOSER_FLOW_STEPS = [
  { title: "Frame ended", right: "18 min" },
  { title: "Aman lost", right: "pays ₹200" },
  { title: "Paid by UPI", right: "₹200 locked" },
  { title: "Next frame started", right: "same players" },
];

function tileStyle(state: TileState) {
  if (state === "running") {
    return {
      box: "border-sky-400/40 bg-sky-500/18 text-sky-100",
      dot: "bg-sky-400 animate-pulse",
      sub: "text-sky-200/90",
    };
  }
  if (state === "pay") {
    return {
      box: "border-amber-400/45 bg-amber-500/18 text-amber-100",
      dot: "bg-amber-400 animate-ping",
      sub: "text-amber-200/95",
    };
  }
  return {
    box: "border-emerald-400/35 bg-emerald-500/14 text-emerald-100",
    dot: "bg-emerald-400",
    sub: "text-emerald-200/85",
  };
}

/**
 * Interactive Aadant28-inspired 3D Blueprint Club Board + Loser Pays Flow widget.
 * Uses compact tabs on mobile to avoid vertical scroll while showing both side-by-side on desktop.
 */
export function AadantBlueprintShowcase() {
  const [mobileTab, setMobileTab] = useState<"board" | "loser">("board");
  const [tiles, setTiles] = useState<DemoTile[]>(INITIAL_TILES);
  const [activeStep, setActiveStep] = useState(3);
  const [splitMode, setSplitMode] = useState<"loser" | "split">("loser");

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 4);
    }, 2200);
    return () => clearInterval(timer);
  }, []);

  function cycleTile(tileId: string) {
    setTiles((prev) =>
      prev.map((t) => {
        if (t.id !== tileId) return t;
        if (t.state === "free") {
          return { ...t, state: "running", meta: "0:08 · Live" };
        }
        if (t.state === "running") {
          return { ...t, state: "pay", meta: "Pay ₹180" };
        }
        return { ...t, state: "free", meta: "Free" };
      })
    );
  }

  const runningCount = tiles.filter((t) => t.state === "running").length;
  const freeCount = tiles.filter((t) => t.state === "free").length;
  const payCount = tiles.filter((t) => t.state === "pay").length;

  return (
    <section className="space-y-3 sm:space-y-5">
      {/* Header + Mobile Compact Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-sky-300">
            Interactive Preview
          </p>
          <h2 className="font-luxury text-xl font-semibold text-white sm:text-3xl">
            Live Club Board &amp; Loser Pays
          </h2>
        </div>

        <div className="liquid-pill inline-flex rounded-xl p-1 text-[11px] font-semibold md:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("board")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mobileTab === "board"
                ? "bg-sky-500/30 text-sky-100 shadow-sm"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Club Board
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("loser")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mobileTab === "loser"
                ? "bg-amber-400/25 text-amber-100 shadow-sm"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Loser Pays
          </button>
        </div>
      </div>

      {/* Interactive Blueprint Cards (Tabs on mobile, 2-up 3D tilt on desktop) */}
      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {/* Card 1: Interactive Color-Coded Club Board */}
        <article
          className={`blueprint-board blueprint-tilt blueprint-tilt-left rounded-2xl p-4 sm:rounded-3xl sm:p-6 space-y-3.5 ${
            mobileTab === "board" ? "block" : "hidden md:block"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-white">
                Tables · Live Floor
              </p>
              <p className="text-[10px] text-sky-200/75">
                Tap any table tile to preview status change
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-sky-200">
                {runningCount} Play
              </span>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                {freeCount} Free
              </span>
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200">
                {payCount} Pay
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            {tiles.map((t) => {
              const s = tileStyle(t.state);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => cycleTile(t.id)}
                  className={`rounded-xl border px-2.5 py-2.5 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:scale-[0.95] ${s.box}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{t.label}</span>
                    <span className="relative flex h-2 w-2">
                      <span
                        className={`inline-flex h-2 w-2 rounded-full ${s.dot}`}
                      />
                    </span>
                  </div>
                  <p className={`mt-1 truncate text-[10px] font-medium tabular-nums ${s.sub}`}>
                    {t.meta}
                  </p>
                </button>
              );
            })}
          </div>
        </article>

        {/* Card 2: Animated Loser Pays & Instant Rematch Flow */}
        <article
          className={`blueprint-board blueprint-tilt blueprint-tilt-right rounded-2xl p-4 sm:rounded-3xl sm:p-6 space-y-3 ${
            mobileTab === "loser" ? "block" : "hidden md:block"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-white">
                Table 2 · Frame Settlement
              </p>
              <p className="text-[10px] text-sky-200/75">
                {splitMode === "loser"
                  ? "Loser pays full ₹200 · 1-tap rematch"
                  : "Fair split · ₹100 × 2 locked shares"}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setSplitMode((m) => (m === "loser" ? "split" : "loser"))
                }
                className="rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[10px] font-semibold text-sky-100 transition hover:bg-sky-500/25 active:scale-95"
              >
                {splitMode === "loser" ? "Mode: Loser Pays" : "Mode: 2x Split"}
              </button>
              <button
                type="button"
                onClick={() => setActiveStep((prev) => (prev + 1) % 4)}
                title="Replay step"
                className="rounded-full border border-white/15 bg-white/10 p-1.5 text-zinc-200 transition hover:bg-white/20 active:scale-95"
              >
                <RotateCw className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {LOSER_FLOW_STEPS.map((step, idx) => {
              const reached = idx <= activeStep;
              const isCurrent = idx === activeStep;
              const rightLabel =
                idx === 1 && splitMode === "split"
                  ? "2P split ₹100 ea"
                  : idx === 2 && splitMode === "split"
                  ? "₹100 × 2 locked"
                  : step.right;

              return (
                <div
                  key={step.title}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all duration-300 ${
                    isCurrent
                      ? "border-sky-400/45 bg-slate-900/95 shadow-[0_0_20px_-8px_rgba(56,189,248,0.55)] scale-[1.01]"
                      : reached
                      ? "border-white/10 bg-slate-950/75"
                      : "border-white/5 bg-slate-950/35 opacity-55"
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium text-white">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                        reached ? "text-emerald-400" : "text-zinc-600"
                      }`}
                    />
                    {step.title}
                  </span>
                  <span className="font-mono text-[10px] text-sky-200/85 tabular-nums">
                    {rightLabel}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-0.5 text-[10px] text-sky-200/80">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-amber-300" />
              Next frame keeps same players automatically
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}
