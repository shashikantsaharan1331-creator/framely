import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  Crown,
  IndianRupee,
  Play,
  QrCode,
  ShieldCheck,
  Split,
  Timer,
  Tv,
} from "lucide-react";
import { MarketingShell } from "@/components/marketing-shell";
import { AadantBlueprintShowcase } from "@/components/aadant-blueprint-showcase";

const FEATURES = [
  {
    icon: QrCode,
    title: "Table QR Timers",
    desc: "Scan & start frame. Zero app install.",
    accent: "text-violet-300 border-violet-400/25 bg-violet-500/15",
  },
  {
    icon: IndianRupee,
    title: "Loser Pays & Split",
    desc: "Exact ₹ UPI QR + loser or split tags.",
    accent: "text-[#f7dec0] border-[#f0c48d]/30 bg-[#eab377]/15",
  },
  {
    icon: ShieldCheck,
    title: "Anti-Skim Vault",
    desc: "Live Cash vs UPI & cancel audit logs.",
    accent: "text-amber-300 border-amber-400/25 bg-amber-500/15",
  },
  {
    icon: Timer,
    title: "1-Tap Rematch",
    desc: "Next frame starts with same players.",
    accent: "text-rose-300 border-rose-400/25 bg-rose-500/15",
  },
  {
    icon: ClipboardCheck,
    title: "Shift Handover",
    desc: "Cash drawer check in one tap.",
    accent: "text-teal-300 border-teal-400/25 bg-teal-500/15",
  },
  {
    icon: Tv,
    title: "TV Wall & Ranks",
    desc: "Live floor screen + player leaderboard.",
    accent: "text-fuchsia-300 border-fuchsia-400/25 bg-fuchsia-500/15",
  },
];

export default function FeaturesPage() {
  return (
    <MarketingShell contentClassName="space-y-5 sm:space-y-8 animate-fade-up">
      {/* Page Title Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300">
            Features &amp; Live Board
          </p>
          <h1 className="font-luxury text-2xl font-semibold text-white sm:text-4xl">
            Built for Modern Clubs
          </h1>
        </div>
        <Link
          href="/t"
          className="liquid-pill inline-flex items-center gap-1.5 rounded-full border-[#f0c48d]/25 px-3.5 py-2 text-xs font-semibold text-[#f0c48d] transition hover:bg-white/10"
        >
          <Split className="h-3.5 w-3.5" />
          Live Table View →
        </Link>
      </div>

      {/* 6-Card Bento Highlights */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3">
        {FEATURES.map((f) => {
          const Icon = f.icon;
          return (
            <article
              key={f.title}
              className="liquid-glass group flex h-full flex-col justify-between rounded-2xl p-3.5 space-y-2 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#f3d59b]/35 sm:rounded-[1.75rem] sm:p-6 sm:space-y-3"
            >
              <div className="space-y-2">
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border sm:h-10 sm:w-10 ${f.accent}`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <h2 className="text-xs font-bold leading-snug tracking-tight text-white sm:text-base">
                  {f.title}
                </h2>
              </div>
              <p className="text-[11px] leading-snug text-zinc-300/90 sm:text-xs">
                {f.desc}
              </p>
            </article>
          );
        })}
      </section>

      {/* Interactive Blueprint Board & Loser Pays Preview */}
      <AadantBlueprintShowcase />

      {/* Next-Page Navigation Bar */}
      <div className="liquid-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:rounded-3xl sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/pricing"
            className="liquid-pill inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#f0c48d] transition hover:bg-white/10"
          >
            See Pricing Plans
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/demo"
            className="liquid-pill inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/15"
          >
            <Play className="h-3.5 w-3.5" />
            45s Interactive Demo
          </Link>
        </div>

        <Link
          href="/signup"
          className="glass-shimmer inline-flex items-center gap-1.5 rounded-xl border border-[#f0c48d]/55 bg-gradient-to-r from-[#eab377] to-[#d4944e] px-5 py-2.5 text-xs font-bold text-[#140e09] shadow transition hover:brightness-105"
        >
          <Crown className="h-3.5 w-3.5" />
          Start 7-Day Free Trial
        </Link>
      </div>
    </MarketingShell>
  );
}
