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
  { id: "T1", label: "Table 1", state: "running", meta: "0:42 · ₹420" },
  { id: "T2", label: "Table 2", state: "running", meta: "Frame 3" },
  { id: "T3", label: "Table 3", state: "free", meta: "Ready" },
  { id: "T4", label: "Table 4", state: "pay", meta: "Due ₹200" },
  { id: "T5", label: "Table 5", state: "free", meta: "Ready" },
  { id: "T6", label: "Table 6", state: "pay", meta: "Due ₹360" },
];

const LOSER_FLOW_STEPS = [
  { title: "Timer stopped", right: "18 min" },
  { title: "Loser tagged", right: "Aman · ₹200" },
  { title: "Locked UPI settled", right: "Verified ✓" },
  { title: "Rematch ready", right: "Same players" },
];

function tileStyle(state: TileState) {
  if (state === "running") {
    return {
      box: "border-violet-400/40 bg-violet-500/16 text-violet-100",
      dot: "bg-violet-400 animate-pulse",
      sub: "text-violet-200/90",
    };
  }
  if (state === "pay") {
    return {
      box: "border-[#f0c48d]/45 bg-[#eab377]/16 text-[#f7dec0]",
      dot: "bg-[#f0c48d] animate-ping",
      sub: "text-[#f0c48d]/95",
    };
  }
  return {
    box: "border-teal-400/35 bg-teal-500/14 text-teal-100",
    dot: "bg-teal-400",
    sub: "text-teal-200/85",
  };
}

/**
 * Interactive Framely Noir Parlor Simulator:
 * 1) Live Floor Radar (tap any table to cycle Free / In Play / Due)
 * 2) Loser Pays & 1-Tap Rematch simulator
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
          return { ...t, state: "pay", meta: "Due ₹180" };
        }
        return { ...t, state: "free", meta: "Ready" };
      })
    );
  }

  const runningCount = tiles.filter((t) => t.state === "running").length;
  const freeCount = tiles.filter((t) => t.state === "free").length;
  const payCount = tiles.filter((t) => t.state === "pay").length;

  return (
    <section className="space-y-3 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f0c48d]">
            Interactive Lounge
          </p>
          <h2 className="font-luxury text-xl font-semibold text-white sm:text-3xl">
            Live Floor &amp; Loser Pays
          </h2>
        </div>

        <div className="liquid-pill inline-flex rounded-xl p-1 text-[11px] font-semibold md:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("board")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mobileTab === "board"
                ? "bg-violet-500/30 text-violet-100 shadow-sm"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Floor Radar
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("loser")}
            className={`rounded-lg px-3 py-1.5 transition ${
              mobileTab === "loser"
                ? "bg-[#eab377]/25 text-[#f7dec0] shadow-sm"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Loser Pays
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        {/* Card 1: Signature Noir Parlor Floor Radar */}
        <article
          className={`parlor-deck blueprint-tilt blueprint-tilt-left rounded-2xl p-4 sm:rounded-3xl sm:p-6 space-y-3.5 ${
            mobileTab === "board" ? "block" : "hidden md:block"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-white">
                Counter Floor Radar
              </p>
              <p className="text-[10px] text-zinc-400">
                Tap any table tile to preview state transitions
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
              <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-violet-200">
                {runningCount} Play
              </span>
              <span className="rounded-full bg-teal-500/20 px-2 py-0.5 text-teal-200">
                {freeCount} Free
              </span>
              <span className="rounded-full bg-[#eab377]/20 px-2 py-0.5 text-[#f7dec0]">
                {payCount} Due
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
                    <span className="text-[11px] font-bold">{t.label}</span>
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

        {/* Card 2: Interactive Loser Pays & 1-Tap Rematch Sequence */}
        <article
          className={`parlor-deck blueprint-tilt blueprint-tilt-right rounded-2xl p-4 sm:rounded-3xl sm:p-6 space-y-3 ${
            mobileTab === "loser" ? "block" : "hidden md:block"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-white">
                Frame Settlement &amp; Rematch
              </p>
              <p className="text-[10px] text-zinc-400">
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
                className="rounded-full border border-[#f0c48d]/35 bg-[#eab377]/15 px-2.5 py-1 text-[10px] font-semibold text-[#f7dec0] transition hover:bg-[#eab377]/25 active:scale-95"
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
                      ? "border-[#f0c48d]/45 bg-[#151122] shadow-[0_0_20px_-8px_rgba(234,179,119,0.5)] scale-[1.01]"
                      : reached
                      ? "border-white/10 bg-[#0d0a15]/85"
                      : "border-white/5 bg-[#0d0a15]/40 opacity-55"
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium text-white">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                        reached ? "text-[#f0c48d]" : "text-zinc-600"
                      }`}
                    />
                    {step.title}
                  </span>
                  <span className="font-mono text-[10px] text-violet-200/90 tabular-nums">
                    {rightLabel}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-0.5 text-[10px] text-zinc-300">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-[#f0c48d]" />
              Rematch preserves player names automatically
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}
