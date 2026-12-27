import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Crown,
  LogIn,
  Sparkles,
  Users,
} from "lucide-react";
import { HomeShowcase } from "@/components/home-showcase";

export default function HomePage() {
  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-hidden px-5 py-8 text-white sm:px-8 sm:py-12">
      <div className="mx-auto max-w-6xl space-y-16 sm:space-y-24 animate-fade-up">
        {/* Top Navigation */}
        <header className="liquid-glass flex flex-wrap items-center justify-between gap-4 rounded-3xl px-6 py-4">
          <div className="flex items-center gap-3">
            <span
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#f3d59b]/40 bg-gradient-to-br from-emerald-500 via-emerald-700 to-emerald-950 shadow-md"
              aria-hidden="true"
            >
              <span className="h-3.5 w-3.5 rounded-full bg-white/95 text-[9px] font-black leading-[14px] text-emerald-950 text-center">
                8
              </span>
            </span>
            <div>
              <p className="font-luxury text-lg font-semibold tracking-wide text-white leading-none">
                Framely
              </p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
                Snooker & Pool Club OS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/demo"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              Demo
            </Link>
            <a
              href="#pricing"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              Pricing
            </a>
            <Link
              href="/login"
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-zinc-100 transition hover:bg-white/15"
            >
              <LogIn className="h-3.5 w-3.5 text-emerald-300" />
              Login
            </Link>
            <a
              href="#register"
              className="glass-shimmer inline-flex items-center gap-1.5 rounded-full border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] to-[#e5c158] px-4 py-2 text-xs font-bold text-zinc-950 shadow transition hover:brightness-105"
            >
              <Crown className="h-3.5 w-3.5" />
              Sign Up Free
            </a>
          </div>
        </header>

        {/* Hero Section */}
        <section className="luxury-vault relative overflow-hidden rounded-[2.5rem] px-7 py-12 sm:px-14 sm:py-20">
          <div className="max-w-3xl space-y-7">
            <span className="brass-pill inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-[#f8e6bd]">
              <Sparkles className="h-3.5 w-3.5 text-[#d4af37]" />
              7-Day Free Trial · Ready in 60 Seconds
            </span>

            <h1 className="font-luxury text-4xl font-semibold leading-[1.08] tracking-tight text-[#fffdf7] sm:text-6xl">
              Run Every Snooker Table From QR Check-In to Final UPI Settlement.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-zinc-300/95 sm:text-lg">
              Give players a luxury table-side timer, empower counter staff with
              1-tap controls, and protect your club revenue with an
              anti-skimming Owner Vault.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <a
                href="#register"
                className="glass-shimmer inline-flex items-center justify-center gap-2.5 rounded-2xl border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#c99b2e] px-7 py-4 text-sm font-bold text-zinc-950 shadow-[0_18px_40px_-12px_rgba(212,175,55,0.45)] transition hover:brightness-105 active:scale-[0.985]"
              >
                Create Club Account (7-Day Trial)
                <ArrowRight className="h-4 w-4" />
              </a>

              <Link
                href="/demo"
                className="liquid-glass inline-flex items-center justify-center gap-2 rounded-2xl border-emerald-400/35 bg-emerald-500/15 px-6 py-4 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/25 active:scale-[0.985]"
              >
                Watch 45s Phone Demo →
              </Link>

              <Link
                href="/login"
                className="liquid-pill inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-4 text-sm font-semibold text-zinc-100 transition hover:bg-white/10 active:scale-[0.985]"
              >
                <Users className="h-4 w-4 text-emerald-300" />
                Owner &amp; Staff Login
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-7 gap-y-3 pt-3 text-xs sm:text-sm text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Works on any phone & tablet
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Peak hours & extra-player pricing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Zero hardware lock-in
              </span>
            </div>
          </div>
        </section>

        {/* Scroll-Animated Feature Cards + 3-Step Beam + Registration Vault */}
        <HomeShowcase />

        <footer className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3 text-[11px] text-zinc-400">
          <span>Framely — Snooker & Pool Club Management OS</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/login" className="hover:text-white">
              Login
            </Link>
            <Link href="/signup" className="hover:text-white">
              Sign Up
            </Link>
            <Link href="/t" className="hover:text-white">
              Player Demo
            </Link>
            <Link href="/console" className="hover:text-white">
              Operations Hub
            </Link>
          </div>
        </footer>
      </div>
    </main>
  );
}
