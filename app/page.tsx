import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Crown,
  IndianRupee,
  LayoutGrid,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
} from "lucide-react";
import { MarketingShell } from "@/components/marketing-shell";

const PAGE_LINKS = [
  {
    href: "/features",
    icon: LayoutGrid,
    title: "Features",
    desc: "Live board & 6 highlights",
    accent: "text-violet-300 border-violet-400/25 bg-violet-500/15",
  },
  {
    href: "/pricing",
    icon: IndianRupee,
    title: "Pricing",
    desc: "Plans, setup & FAQ",
    accent: "text-[#f7dec0] border-[#f0c48d]/30 bg-[#eab377]/15",
  },
  {
    href: "/signup",
    icon: Crown,
    title: "Launch Club",
    desc: "7-day free trial in 60s",
    accent: "text-teal-200 border-teal-400/25 bg-teal-500/15",
  },
];

export default function HomePage() {
  return (
    <MarketingShell contentClassName="flex flex-col justify-center gap-4 sm:gap-6 animate-fade-up">
      {/* Focused Zero-Scroll Hero Section */}
      <section className="luxury-vault relative overflow-hidden rounded-[1.75rem] px-5 py-6 sm:rounded-[2.5rem] sm:px-12 sm:py-14">
        <div className="grid items-center gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-4 sm:space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 text-[11px] font-semibold text-violet-100 sm:px-4 sm:py-1.5 sm:text-xs">
              <Sparkles className="h-3 w-3 text-[#f0c48d] sm:h-3.5 sm:w-3.5" />
              7-Day Free Trial · 60s Setup
            </span>

            <h1 className="font-luxury text-[1.85rem] font-semibold leading-[1.08] tracking-tight text-[#fffdf9] sm:text-5xl lg:text-[3.4rem]">
              Snooker Table QR Timers &amp; Locked UPI Billing.
            </h1>

            <p className="max-w-xl text-xs leading-relaxed text-zinc-300 sm:text-base">
              Players scan to start. Loser pays or splits. Staff verify UPI in
              one tap. Owners stop cash skimming.
            </p>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
              <Link
                href="/signup"
                className="glass-shimmer col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-[#f0c48d]/55 bg-gradient-to-r from-[#eab377] via-[#f3d1a4] to-[#d4944e] px-5 py-3 text-xs font-bold text-[#140e09] shadow-[0_14px_30px_-10px_rgba(234,179,119,0.42)] transition hover:brightness-105 active:scale-[0.985] sm:w-auto sm:rounded-2xl sm:px-7 sm:py-3.5 sm:text-sm"
              >
                Start 7-Day Free Trial
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </Link>

              <Link
                href="/demo"
                className="liquid-glass inline-flex items-center justify-center gap-1.5 rounded-xl border-violet-400/35 bg-violet-500/15 px-3 py-2.5 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/25 active:scale-[0.985] sm:rounded-2xl sm:px-5 sm:py-3.5 sm:text-sm"
              >
                45s Demo →
              </Link>

              <Link
                href="/login"
                className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-zinc-100 transition hover:bg-white/10 active:scale-[0.985] sm:rounded-2xl sm:px-5 sm:py-3.5 sm:text-sm"
              >
                <Users className="h-3.5 w-3.5 text-[#f0c48d] sm:h-4 sm:w-4" />
                Club Login
              </Link>
            </div>
          </div>

          {/* Compact Noir Parlor Snapshot */}
          <div className="lg:col-span-5">
            <div className="parlor-deck blueprint-tilt blueprint-tilt-right font-pricing rounded-2xl p-3.5 space-y-2.5 sm:rounded-3xl sm:p-5 sm:space-y-4">
              <div className="flex items-center justify-between border-b border-[#f0c48d]/15 pb-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f0c48d]">
                  Club Snapshot
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-400/35 bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
                  <CheckCircle2 className="h-2.5 w-2.5" />
                  No Hardware
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <Link
                  href="/pricing"
                  className="rounded-xl border border-violet-400/25 bg-[#110d1b]/80 px-2 py-2.5 transition hover:border-violet-400/50"
                >
                  <p className="text-[10px] text-zinc-400">Starter</p>
                  <p className="mt-0.5 text-sm font-semibold text-violet-300 sm:text-base">
                    ₹399<span className="text-[10px] font-normal text-zinc-400">/mo</span>
                  </p>
                  <p className="mt-0.5 text-[9px] text-zinc-400">≤4 tables</p>
                </Link>

                <Link
                  href="/pricing"
                  className="rounded-xl border border-[#f0c48d]/45 bg-[#eab377]/12 px-2 py-2.5 transition hover:border-[#f0c48d]/75"
                >
                  <p className="text-[10px] font-medium text-[#f7dec0]">Pro</p>
                  <p className="mt-0.5 text-sm font-semibold text-[#f0c48d] sm:text-base">
                    ₹599<span className="text-[10px] font-normal text-zinc-300">/mo</span>
                  </p>
                  <p className="mt-0.5 text-[9px] text-zinc-300">Unlimited</p>
                </Link>

                <Link
                  href="/pricing"
                  className="rounded-xl border border-white/10 bg-[#110d1b]/70 px-2 py-2.5 transition hover:border-amber-300/40"
                >
                  <p className="text-[10px] text-zinc-400">Setup</p>
                  <p className="mt-0.5 text-sm font-semibold text-amber-200 sm:text-base">
                    ₹1,500
                  </p>
                  <p className="mt-0.5 text-[9px] text-zinc-400">One-time</p>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-medium text-zinc-300">
                <div className="flex items-center justify-center gap-1 rounded-xl border border-[#f0c48d]/20 bg-[#110d1b]/75 px-1.5 py-2">
                  <Lock className="h-3 w-3 shrink-0 text-[#f0c48d]" />
                  <span className="truncate">UPI Lock</span>
                </div>
                <div className="flex items-center justify-center gap-1 rounded-xl border border-teal-400/20 bg-[#110d1b]/75 px-1.5 py-2">
                  <Volume2 className="h-3 w-3 shrink-0 text-teal-300" />
                  <span className="truncate">Alerts</span>
                </div>
                <div className="flex items-center justify-center gap-1 rounded-xl border border-violet-400/20 bg-[#110d1b]/75 px-1.5 py-2">
                  <ShieldCheck className="h-3 w-3 shrink-0 text-violet-300" />
                  <span className="truncate">Vault</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Direct Page Jump Strip — Zero Scrolling Needed */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {PAGE_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="liquid-glass group flex flex-col justify-between gap-2 rounded-2xl p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#f0c48d]/40 sm:flex-row sm:items-center sm:rounded-3xl sm:px-5 sm:py-4"
            >
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3 min-w-0">
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border sm:h-9 sm:w-9 ${item.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white sm:text-sm">
                    {item.title}
                  </p>
                  <p className="hidden truncate text-[11px] text-zinc-400 sm:block">
                    {item.desc}
                  </p>
                </div>
              </div>
              <ArrowRight className="hidden h-4 w-4 shrink-0 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-[#f0c48d] sm:block" />
            </Link>
          );
        })}
      </section>
    </MarketingShell>
  );
}
