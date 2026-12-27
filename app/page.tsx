import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Crown,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
} from "lucide-react";
import { HomeShowcase } from "@/components/home-showcase";

export default function HomePage() {
  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-x-clip px-3.5 py-4 text-white sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl space-y-6 sm:space-y-14 animate-fade-up">
        {/* Compact Single-Bar Navigation */}
        <header className="liquid-glass flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 sm:rounded-3xl sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#f0c48d]/50 bg-gradient-to-br from-[#eab377] via-[#9b5923] to-[#1a101d] shadow-md sm:h-10 sm:w-10"
              aria-hidden="true"
            >
              <span className="h-3 w-3 rounded-full bg-white/95 text-[8px] font-black leading-[12px] text-[#1a101d] text-center sm:h-3.5 sm:w-3.5 sm:text-[9px] sm:leading-[14px]">
                8
              </span>
            </span>
            <div className="min-w-0">
              <p className="font-luxury truncate text-base font-semibold tracking-wide text-white leading-none sm:text-lg">
                Framely
              </p>
              <p className="mt-0.5 truncate text-[9px] font-semibold uppercase tracking-[0.16em] text-[#f0c48d] sm:text-[10px] sm:tracking-[0.2em]">
                Club OS
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Link
              href="/demo"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              Demo
            </Link>
            <a
              href="#pricing"
              className="liquid-pill inline-flex items-center rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-[#f0c48d] transition hover:bg-white/10 sm:px-3.5 sm:py-2 sm:text-xs"
            >
              Plans
            </a>
            <Link
              href="/login"
              className="liquid-pill inline-flex items-center justify-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-zinc-100 transition hover:bg-white/15 sm:px-4 sm:py-2 sm:text-xs"
            >
              <LogIn className="h-3 w-3 text-violet-300 sm:h-3.5 sm:w-3.5" />
              Login
            </Link>
            <a
              href="#register"
              className="glass-shimmer inline-flex items-center justify-center gap-1 rounded-full border border-[#f0c48d]/55 bg-gradient-to-r from-[#eab377] to-[#d4944e] px-3 py-1.5 text-[11px] font-bold text-[#140e09] shadow transition hover:brightness-105 sm:px-4 sm:py-2 sm:text-xs"
            >
              <Crown className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              Try Free
            </a>
          </div>
        </header>

        {/* Compact Obsidian Noir Hero Section */}
        <section className="luxury-vault relative overflow-hidden rounded-[1.75rem] px-4 py-5 sm:rounded-[2.5rem] sm:px-12 sm:py-14">
          <div className="grid items-center gap-5 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-4 sm:space-y-6 lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 text-[11px] font-semibold text-violet-100 sm:px-4 sm:py-1.5 sm:text-xs">
                <Sparkles className="h-3 w-3 text-[#f0c48d] sm:h-3.5 sm:w-3.5" />
                7-Day Free Trial · 60s Setup
              </span>

              <h1 className="font-luxury text-[1.75rem] font-semibold leading-[1.1] tracking-tight text-[#fffdf9] sm:text-5xl lg:text-[3.4rem]">
                Snooker Table QR Timers &amp; Locked UPI Billing.
              </h1>

              <p className="max-w-xl text-xs leading-relaxed text-zinc-300 sm:text-base">
                Players scan to start. Loser pays or splits. Owners stop cash skimming.
              </p>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                <a
                  href="#register"
                  className="glass-shimmer col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-[#f0c48d]/55 bg-gradient-to-r from-[#eab377] via-[#f3d1a4] to-[#d4944e] px-5 py-3 text-xs font-bold text-[#140e09] shadow-[0_14px_30px_-10px_rgba(234,179,119,0.42)] transition hover:brightness-105 active:scale-[0.985] sm:w-auto sm:rounded-2xl sm:px-7 sm:py-3.5 sm:text-sm"
                >
                  Start 7-Day Free Trial
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </a>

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
                  <div className="rounded-xl border border-violet-400/25 bg-[#110d1b]/80 px-2 py-2.5">
                    <p className="text-[10px] text-zinc-400">Starter</p>
                    <p className="mt-0.5 text-sm font-semibold text-violet-300 sm:text-base">
                      ₹399<span className="text-[10px] font-normal text-zinc-400">/mo</span>
                    </p>
                    <p className="mt-0.5 text-[9px] text-zinc-400">≤4 tables</p>
                  </div>

                  <div className="rounded-xl border border-[#f0c48d]/45 bg-[#eab377]/12 px-2 py-2.5">
                    <p className="text-[10px] font-medium text-[#f7dec0]">Pro</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#f0c48d] sm:text-base">
                      ₹599<span className="text-[10px] font-normal text-zinc-300">/mo</span>
                    </p>
                    <p className="mt-0.5 text-[9px] text-zinc-300">Unlimited</p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#110d1b]/70 px-2 py-2.5">
                    <p className="text-[10px] text-zinc-400">Setup</p>
                    <p className="mt-0.5 text-sm font-semibold text-amber-200 sm:text-base">
                      ₹1,500
                    </p>
                    <p className="mt-0.5 text-[9px] text-zinc-400">One-time</p>
                  </div>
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

        {/* Compact Bento Highlights + Pricing + Onboarding */}
        <HomeShowcase />

        <footer className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-[11px] text-zinc-400">
          <span>Framely Club OS</span>
          <div className="flex items-center gap-3.5">
            <Link href="/login" className="hover:text-white">
              Login
            </Link>
            <Link href="/signup" className="hover:text-white">
              Sign Up
            </Link>
            <Link href="/t" className="hover:text-white">
              Demo
            </Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
