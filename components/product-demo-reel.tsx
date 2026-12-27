"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Crown,
  Lock,
  MessageCircle,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Split,
  Volume2,
  Wifi,
} from "lucide-react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";
import { toWhatsAppDigits } from "@/lib/player-info";

type DemoChapter = {
  id: number;
  startSec: number;
  endSec: number;
  label: string;
  title: string;
  subtitle: string;
  pillText: string;
};

const TOTAL_DEMO_SECONDS = 45;

const DEMO_CHAPTERS: DemoChapter[] = [
  {
    id: 0,
    startSec: 0,
    endSec: 11,
    label: "01 · QR Scan & Check-In",
    title: "Player scans Table QR — frame opens in 4 seconds",
    subtitle:
      "Player enters name & optional WhatsApp number right on their phone. Running tables are locked against disturbance.",
    pillText: "No App Download Needed",
  },
  {
    id: 1,
    startSec: 11,
    endSec: 23,
    label: "02 · Live Timer & Sound Alert",
    title: "Baize timer ticks live with counter tablet chime",
    subtitle:
      "Players view real-time hourly fare & request pauses. Counter staff receive instant audio chime alerts on their tablet.",
    pillText: "Live Sync Every 5s",
  },
  {
    id: 2,
    startSec: 23,
    endSec: 34,
    label: "03 · Locked Exact UPI QR",
    title: "Uneditable UPI QR + automatic fair split billing",
    subtitle:
      "Exact frame amount (₹182.50) locks into your club UPI QR so nobody pays ₹1 less—plus 1-tap split per player.",
    pillText: "Exact-Amount UPI Lock",
  },
  {
    id: 3,
    startSec: 34,
    endSec: 45,
    label: "04 · Anti-Skimming Vault",
    title: "Owner Vault + 1-tap WhatsApp EOD closing report",
    subtitle:
      "Cash vs. UPI totals, shift drawer variance, and every cancellation log stream live to your Owner phone.",
    pillText: "Anti-Skimming Protected",
  },
];

function formatClock(totalSec: number) {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = String(Math.floor(safe / 3600)).padStart(2, "0");
  const m = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
  const s = String(safe % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function formatDemoTime(sec: number) {
  const safe = Math.max(0, Math.min(TOTAL_DEMO_SECONDS, Math.floor(sec)));
  const m = String(Math.floor(safe / 60)).padStart(2, "0");
  const s = String(safe % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function ProductDemoReel({
  supportWhatsapp = null,
  supportEmail = null,
}: {
  supportWhatsapp?: string | null;
  supportEmail?: string | null;
}) {
  const [playing, setPlaying] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [splitPlayers, setSplitPlayers] = useState(2);
  const [fetchedWhatsapp, setFetchedWhatsapp] = useState<string | null>(null);
  const [fetchedEmail, setFetchedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (supportWhatsapp || supportEmail) return;
    let cancelled = false;
    void fetchJson<{
      supportWhatsapp?: string | null;
      supportEmail?: string | null;
    }>("/api/auth/login", { cache: "no-store" }).then(({ ok, data }) => {
      if (cancelled || !ok) return;
      if (data.supportWhatsapp) setFetchedWhatsapp(data.supportWhatsapp);
      if (data.supportEmail) setFetchedEmail(data.supportEmail);
    });
    return () => {
      cancelled = true;
    };
  }, [supportWhatsapp, supportEmail]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => (prev >= TOTAL_DEMO_SECONDS ? 0 : prev + 0.25));
    }, 250);
    return () => clearInterval(timer);
  }, [playing]);

  const activeChapter =
    DEMO_CHAPTERS.find(
      (c) => elapsedSec >= c.startSec && elapsedSec < c.endSec
    ) ?? DEMO_CHAPTERS[DEMO_CHAPTERS.length - 1];

  const overallPct = Math.min(100, (elapsedSec / TOTAL_DEMO_SECONDS) * 100);
  const liveFrameSeconds = 4368 + Math.floor(elapsedSec * 4);
  const liveAmount = Number(((liveFrameSeconds / 3600) * 150).toFixed(2));
  const effectiveWhatsapp = supportWhatsapp ?? fetchedWhatsapp;
  const effectiveEmail = supportEmail ?? fetchedEmail;
  const whatsappDigits = effectiveWhatsapp
    ? toWhatsAppDigits(effectiveWhatsapp)
    : "";
  const demoWhatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        "Hi Framely team! I watched the 45s demo and want to set up Framely for my snooker club."
      )}`
    : null;

  function jumpToChapter(idx: number) {
    const ch = DEMO_CHAPTERS[idx];
    if (!ch) return;
    setElapsedSec(ch.startSec + 0.1);
  }

  return (
    <section id="demo" className="scroll-mt-10 space-y-6">
      <div className="luxury-vault relative overflow-hidden rounded-[2.25rem] p-6 sm:p-10 lg:p-12">
        {/* Subtle ambient radial accents */}
        <div
          className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl animate-orb-slow"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-12 h-72 w-72 rounded-full bg-[#d4af37]/12 blur-3xl animate-orb-reverse"
          aria-hidden="true"
        />

        <div className="relative grid items-center gap-10 lg:grid-cols-12">
          {/* Left: 45-Second Interactive Animated Walkthrough Timeline */}
          <div className="space-y-6 lg:col-span-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="brass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f8e6bd]">
                  <Smartphone className="h-3.5 w-3.5 text-[#d4af37]" />
                  45-Second Interactive Phone Demo
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-200">
                  <span
                    className={`h-1.5 w-1.5 rounded-full bg-emerald-400 ${
                      playing ? "animate-ping" : ""
                    }`}
                  />
                  {formatDemoTime(elapsedSec)} / 00:45
                </span>
              </div>

              <h2 className="font-luxury text-3xl font-semibold leading-tight text-white sm:text-4xl">
                Watch a Live Snooker Frame From Scan to Settlement
              </h2>

              <p className="text-sm leading-relaxed text-zinc-300">
                Tap any stage below or press play to preview real animations
                across the{" "}
                <strong className="text-white">Player Phone Screen</strong>,{" "}
                <strong className="text-white">Locked UPI Checkout</strong>, and{" "}
                <strong className="text-white">Owner Anti-Skimming Vault</strong>.
              </p>
            </div>

            {/* Playback Bar */}
            <div className="liquid-glass-subtle space-y-2.5 rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/40 bg-emerald-500/20 px-3.5 py-1.5 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/30 active:scale-95"
                  >
                    {playing ? (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        Pause Demo
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Play Demo
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setElapsedSec(0);
                      setPlaying(true);
                    }}
                    className="liquid-pill inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:text-white active:scale-95"
                    title="Restart 45s Demo"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Replay
                  </button>
                </div>
                <span className="text-[11px] font-medium text-[#f3d59b]">
                  {activeChapter.pillText}
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-[#f3d59b] to-amber-400 transition-[width] duration-200 ease-linear"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
            </div>

            {/* 4 Interactive Animated Chapters */}
            <div className="space-y-2.5">
              {DEMO_CHAPTERS.map((ch, idx) => {
                const isActive = activeChapter.id === ch.id;
                const duration = ch.endSec - ch.startSec;
                const chapterPct = isActive
                  ? Math.min(
                      100,
                      Math.max(0, ((elapsedSec - ch.startSec) / duration) * 100)
                    )
                  : elapsedSec >= ch.endSec
                  ? 100
                  : 0;

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => jumpToChapter(idx)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition-all duration-300 ${
                      isActive
                        ? "border-[#f3d59b]/45 bg-gradient-to-r from-emerald-500/15 via-white/5 to-[#d4af37]/10 shadow-lg"
                        : "border-white/10 bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider ${
                          isActive ? "text-[#f3d59b]" : "text-zinc-400"
                        }`}
                      >
                        {ch.label}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {formatDemoTime(ch.startSec)}–{formatDemoTime(ch.endSec)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {ch.title}
                    </p>
                    {isActive && (
                      <p className="mt-1 text-xs leading-relaxed text-zinc-300 animate-fade-up">
                        {ch.subtitle}
                      </p>
                    )}
                    <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full transition-[width] duration-200 ${
                          isActive
                            ? "bg-gradient-to-r from-emerald-400 to-[#f3d59b]"
                            : chapterPct === 100
                            ? "bg-emerald-400/50"
                            : "bg-transparent"
                        }`}
                        style={{ width: `${chapterPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Direct WhatsApp / Signup Conversion Row */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {demoWhatsappHref ? (
                <a
                  href={demoWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-shimmer inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-300/45 bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-3 text-xs font-bold text-emerald-950 shadow-lg shadow-emerald-950/40 transition hover:brightness-105 active:scale-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp for Live Demo
                </a>
              ) : (
                <a
                  href={
                    effectiveEmail
                      ? `mailto:${effectiveEmail}?subject=${encodeURIComponent(
                          "Framely Live Snooker Club Demo"
                        )}`
                      : "/#register"
                  }
                  className="glass-shimmer inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-300/45 bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-3 text-xs font-bold text-emerald-950 shadow-lg shadow-emerald-950/40 transition hover:brightness-105 active:scale-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  Book Live Setup &amp; 7-Day Free Trial
                </a>
              )}

              <Link
                href="/#pricing"
                className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-semibold text-[#f3d59b] transition hover:bg-white/10"
              >
                <Crown className="h-3.5 w-3.5 text-[#d4af37]" />
                See Plans (From ₹399/mo)
              </Link>
              <Link
                href="/#register"
                className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-semibold text-zinc-300 transition hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Home
              </Link>
            </div>
          </div>

          {/* Right: Realistic Animated iPhone Screen Mockup */}
          <div className="relative flex flex-col items-center justify-center lg:col-span-6">
            {/* Ambient baize glow halo behind the phone */}
            <div
              className="pointer-events-none absolute h-72 w-72 rounded-full bg-gradient-to-tr from-emerald-500/25 via-teal-400/10 to-[#d4af37]/25 blur-3xl animate-baize-pulse"
              aria-hidden="true"
            />

            {/* Floating callout badges around phone on wide desktop only (never overlaps phone) */}
            <div className="pointer-events-none absolute -left-2 top-8 z-20 hidden xl:flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-zinc-950/90 px-3 py-2 text-[11px] font-semibold text-emerald-200 shadow-xl backdrop-blur-md animate-phone-float">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              iPhone &amp; Android Ready
            </div>
            <div className="pointer-events-none absolute -right-2 bottom-20 z-20 hidden xl:flex items-center gap-2 rounded-2xl border border-[#f3d59b]/35 bg-zinc-950/90 px-3 py-2 text-[11px] font-semibold text-[#f8e6bd] shadow-xl backdrop-blur-md animate-orb-reverse">
              <Lock className="h-3.5 w-3.5 text-[#d4af37]" />
              Exact-Rupee UPI Lock
            </div>

            {/* iPhone 15 Pro Hardware Frame */}
            <div className="animate-phone-float relative w-full max-w-[310px] rounded-[3rem] border-[3px] border-white/25 bg-gradient-to-b from-zinc-800 via-zinc-950 to-zinc-900 p-2.5 shadow-[0_32px_80px_-16px_rgba(0,0,0,0.95),0_0_45px_-12px_rgba(16,185,129,0.28)]">
              {/* Side metallic buttons */}
              <span className="absolute -left-1 top-24 h-8 w-1 rounded-l-full bg-zinc-600/80" />
              <span className="absolute -left-1 top-36 h-11 w-1 rounded-l-full bg-zinc-600/80" />
              <span className="absolute -right-1 top-28 h-14 w-1 rounded-r-full bg-zinc-600/80" />

              {/* Inner Screen Glass */}
              <div className="relative flex h-[540px] flex-col justify-between overflow-hidden rounded-[2.4rem] border border-white/15 bg-[#050b08] p-4 text-white">
                {/* Glossy top-left diagonal sheen */}
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.08] via-transparent to-transparent"
                  aria-hidden="true"
                />

                {/* iOS Status Bar + Dynamic Island */}
                <div className="relative z-10 flex items-center justify-between px-1 pt-0.5 text-[10px] font-semibold text-zinc-200">
                  <span>9:41</span>
                  <div className="flex items-center gap-1.5 rounded-full bg-black px-3 py-1 shadow-inner ring-1 ring-white/10">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        activeChapter.id === 1
                          ? "bg-emerald-400 animate-pulse"
                          : activeChapter.id === 2
                          ? "bg-amber-400 animate-pulse"
                          : "bg-sky-400"
                      }`}
                    />
                    <span className="text-[9px] font-bold tracking-wide text-zinc-200">
                      {activeChapter.id === 0
                        ? "QR Scanner"
                        : activeChapter.id === 1
                        ? "Table 01 · Live"
                        : activeChapter.id === 2
                        ? "UPI Locked"
                        : "Owner Vault"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-zinc-300">
                    <Wifi className="h-3 w-3" />
                    <span className="rounded-sm border border-zinc-400 px-1 text-[8px]">
                      98
                    </span>
                  </div>
                </div>

                {/* Animated Phone Screen Body */}
                <div className="relative z-10 my-auto flex-1 py-3">
                  {activeChapter.id === 0 && (
                    <div
                      key="screen-0"
                      className="animate-screen-in flex h-full flex-col justify-between space-y-3"
                    >
                      <div className="text-center space-y-1">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                          Royal Cue Club
                        </p>
                        <p className="font-luxury text-xl font-semibold text-white">
                          Table 01 · French Baize
                        </p>
                      </div>

                      {/* Animated QR Scanner Target */}
                      <div className="relative mx-auto flex h-36 w-36 items-center justify-center overflow-hidden rounded-3xl border border-emerald-400/35 bg-emerald-950/50 p-3 shadow-inner">
                        <QrCode className="h-24 w-24 text-white/90" />
                        <div className="animate-qr-scan absolute inset-x-2 h-0.5 rounded-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399]" />
                        <span className="absolute left-2.5 top-2.5 h-3 w-3 rounded-tl border-l-2 border-t-2 border-emerald-400" />
                        <span className="absolute right-2.5 top-2.5 h-3 w-3 rounded-tr border-r-2 border-t-2 border-emerald-400" />
                        <span className="absolute bottom-2.5 left-2.5 h-3 w-3 rounded-bl border-b-2 border-l-2 border-emerald-400" />
                        <span className="absolute bottom-2.5 right-2.5 h-3 w-3 rounded-br border-b-2 border-r-2 border-emerald-400" />
                      </div>

                      {/* Simulated Check-in Sheet */}
                      <div className="liquid-glass-subtle space-y-2 rounded-2xl p-3">
                        <div className="flex items-center justify-between text-[10px] text-zinc-400">
                          <span>Player Name</span>
                          <span className="font-mono text-emerald-300">
                            Ready ✓
                          </span>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-black/40 px-3 py-1.5 text-xs font-semibold text-white">
                          Aarav Sharma · +91 98765•••10
                        </div>
                        <div className="glass-shimmer flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 py-2 text-xs font-bold text-emerald-950 shadow">
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Start Frame Now
                        </div>
                      </div>
                    </div>
                  )}

                  {activeChapter.id === 1 && (
                    <div
                      key="screen-1"
                      className="animate-screen-in flex h-full flex-col justify-between space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
                            Table 01 · Playing
                          </p>
                          <p className="text-xs font-semibold text-zinc-200">
                            Player: Aarav Sharma (2P)
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                          LIVE
                        </span>
                      </div>

                      {/* Live Ticking Timer Card */}
                      <div className="luxury-vault rounded-3xl p-4 text-center space-y-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-0.5 text-[9px] font-semibold uppercase tracking-widest text-emerald-200">
                          Active Baize Timer
                        </span>
                        <p className="font-timer text-4xl font-bold tracking-tight text-white">
                          {formatClock(liveFrameSeconds)}
                        </p>
                        <div className="flex items-center justify-center gap-3 text-xs">
                          <span className="text-zinc-400">₹150.00/hr</span>
                          <span className="font-bold text-[#f3d59b]">
                            Current Fare: ₹{liveAmount.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Tablet Sound Alert Simulation Toast */}
                      <div className="rounded-2xl border border-amber-400/35 bg-amber-500/15 p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-200">
                            <Bell className="h-3.5 w-3.5 animate-bounce text-amber-300" />
                            Staff Tablet Chime Pinged
                          </span>
                          <div className="flex items-end gap-0.5 h-3">
                            <span className="animate-sound-bar h-3 w-0.5 rounded-full bg-amber-300" />
                            <span
                              className="animate-sound-bar h-2 w-0.5 rounded-full bg-amber-300"
                              style={{ animationDelay: "150ms" }}
                            />
                            <span
                              className="animate-sound-bar h-3 w-0.5 rounded-full bg-amber-300"
                              style={{ animationDelay: "300ms" }}
                            />
                          </div>
                        </div>
                        <p className="text-[10px] text-amber-100/90">
                          Player tapped <strong>Request Pause</strong> (Cue break).
                          Counter tablet sounds instant chime!
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold">
                        <div className="liquid-pill flex items-center justify-center gap-1 rounded-xl py-2 text-sky-200">
                          <Volume2 className="h-3.5 w-3.5" />
                          Pause Requested
                        </div>
                        <div className="rounded-xl border border-rose-400/40 bg-rose-500/20 py-2 text-center text-rose-100">
                          Stop Frame
                        </div>
                      </div>
                    </div>
                  )}

                  {activeChapter.id === 2 && (
                    <div
                      key="screen-2"
                      className="animate-screen-in flex h-full flex-col justify-between space-y-3"
                    >
                      <div className="text-center space-y-0.5">
                        <p className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
                          <Lock className="h-3 w-3" />
                          Locked UPI Checkout
                        </p>
                        <p className="font-luxury text-3xl font-bold text-white">
                          ₹182.50
                        </p>
                        <p className="text-[10px] text-emerald-300">
                          Exact bill · Cannot be edited in UPI app
                        </p>
                      </div>

                      {/* Locked UPI QR Card */}
                      <div className="mx-auto flex flex-col items-center gap-2 rounded-3xl border border-[#f3d59b]/45 bg-white p-3.5 text-zinc-950 shadow-2xl">
                        <QrCode className="h-28 w-28 text-zinc-900" />
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[9px] font-bold text-emerald-900">
                          upi://pay?am=182.50 · LOCKED
                        </span>
                      </div>

                      {/* Interactive Fair Split Preview */}
                      <div className="liquid-glass-subtle space-y-2 rounded-2xl p-3">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-zinc-300">
                            <Split className="h-3 w-3 text-[#f3d59b]" />
                            Fair Split Calculator
                          </span>
                          <div className="flex gap-1">
                            {[2, 3, 4].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setSplitPlayers(n)}
                                className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                                  splitPlayers === n
                                    ? "bg-[#d4af37] text-zinc-950"
                                    : "bg-white/10 text-zinc-300"
                                }`}
                              >
                                {n}P
                              </button>
                            ))}
                          </div>
                        </div>
                        <p className="text-center font-mono text-sm font-bold text-[#f3d59b]">
                          ₹{(182.5 / splitPlayers).toFixed(2)} per player
                        </p>
                      </div>
                    </div>
                  )}

                  {activeChapter.id === 3 && (
                    <div
                      key="screen-3"
                      className="animate-screen-in flex h-full flex-col justify-between space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f3d59b]">
                            Owner Executive Vault
                          </p>
                          <p className="font-luxury text-lg font-semibold text-white">
                            Today&apos;s Revenue
                          </p>
                        </div>
                        <ShieldCheck className="h-5 w-5 text-[#d4af37]" />
                      </div>

                      <div className="luxury-vault rounded-2xl p-3.5 space-y-2.5">
                        <div className="flex items-baseline justify-between">
                          <span className="font-mono text-2xl font-bold text-white">
                            ₹11,310
                          </span>
                          <span className="text-[10px] text-emerald-300">
                            42 settled frames
                          </span>
                        </div>
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div className="w-[43%] bg-emerald-400 transition-all duration-700" />
                          <div className="w-[57%] bg-sky-400 transition-all duration-700" />
                        </div>
                        <div className="flex justify-between text-[10px]">
                          <span className="text-emerald-300">Cash: ₹4,820</span>
                          <span className="text-sky-300">UPI: ₹6,490</span>
                        </div>
                      </div>

                      <div className="liquid-glass-subtle rounded-2xl p-3 space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">Shift Drawer</span>
                          <span className="font-semibold text-emerald-300">
                            Exact Cash Match ✓
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">Cancelled Audit</span>
                          <span className="font-mono text-zinc-200">
                            0 unlogged
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/20 py-2.5 text-xs font-bold text-emerald-100 shadow-lg">
                        <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                        WhatsApp EOD Summary Sent ✓
                      </div>
                    </div>
                  )}
                </div>

                {/* iPhone Home Indicator */}
                <div className="relative z-10 flex justify-center pt-1">
                  <span className="h-1 w-28 rounded-full bg-white/30" />
                </div>
              </div>
            </div>

            {/* Direct Screen Switcher Pills Below iPhone */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
              {[
                { idx: 0, label: "QR Check-In" },
                { idx: 1, label: "Phone Timer" },
                { idx: 2, label: "Locked UPI" },
                { idx: 3, label: "Owner Vault" },
              ].map((pill) => (
                <button
                  key={pill.idx}
                  type="button"
                  onClick={() => jumpToChapter(pill.idx)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                    activeChapter.id === pill.idx
                      ? "border border-[#f3d59b]/50 bg-[#d4af37]/20 text-[#f8e6bd]"
                      : "liquid-pill text-zinc-400 hover:text-white"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
