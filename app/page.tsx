import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Crown,
  IndianRupee,
  LogIn,
  QrCode,
  ShieldCheck,
  Sparkles,
  Split,
  Timer,
  Tv,
  Users,
} from "lucide-react";

const FEATURES = [
  {
    icon: QrCode,
    title: "Table-Side QR Timers",
    desc: "Players scan a printed table QR, enter their name, and start their frame in seconds—no app download needed.",
    accent: "text-emerald-300 border-emerald-400/25 bg-emerald-500/15",
  },
  {
    icon: IndianRupee,
    title: "Locked-Amount UPI & Split Pay",
    desc: "Generates exact-rupee UPI QRs when a frame stops—no underpayment—plus fair split billing across players.",
    accent: "text-[#f8e6bd] border-[#f3d59b]/30 bg-[#d4af37]/15",
  },
  {
    icon: ShieldCheck,
    title: "Anti-Skimming Owner Vault",
    desc: "Track live Cash vs. UPI collections, every paused break, mandatory cancel reasons, and full audit history.",
    accent: "text-amber-300 border-amber-400/25 bg-amber-500/15",
  },
  {
    icon: Timer,
    title: "Staff Command & Pause Approvals",
    desc: "Counter staff control tables with a 4-digit PIN, approve player pause requests, and send WhatsApp bill receipts.",
    accent: "text-sky-300 border-sky-400/25 bg-sky-500/15",
  },
  {
    icon: ClipboardCheck,
    title: "Shift Cash-in-Drawer Handover",
    desc: "Reconcile outgoing staff shifts against expected cash totals (with optional drawer count) in one tap.",
    accent: "text-teal-300 border-teal-400/25 bg-teal-500/15",
  },
  {
    icon: Tv,
    title: "TV Lounge Display & Leaderboard",
    desc: "Cast live table occupancy on your club TV wall and keep regulars coming back with player leaderboards.",
    accent: "text-purple-300 border-purple-400/25 bg-purple-500/15",
  },
];

export default function HomePage() {
  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-hidden px-4 py-6 text-white sm:px-6">
      <div className="mx-auto max-w-5xl space-y-8 animate-fade-up">
        {/* Top Navigation */}
        <header className="liquid-glass flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-3.5">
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
              href="/login"
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-zinc-100 transition hover:bg-white/15"
            >
              <LogIn className="h-3.5 w-3.5 text-emerald-300" />
              Login
            </Link>
            <Link
              href="/signup"
              className="glass-shimmer inline-flex items-center gap-1.5 rounded-full border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] to-[#e5c158] px-4 py-2 text-xs font-bold text-zinc-950 shadow transition hover:brightness-105"
            >
              <Crown className="h-3.5 w-3.5" />
              Sign Up Free
            </Link>
          </div>
        </header>

        {/* Hero Section */}
        <section className="luxury-vault relative overflow-hidden rounded-[2.25rem] p-7 sm:p-11">
          <div className="max-w-2xl space-y-5">
            <span className="brass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-semibold text-[#f8e6bd]">
              <Sparkles className="h-3 w-3 text-[#d4af37]" />
              7-Day Free Trial · Ready in 60 Seconds
            </span>

            <h1 className="font-luxury text-3xl font-semibold leading-tight tracking-tight text-[#fffdf7] sm:text-5xl">
              Run Every Snooker Table From QR Check-In to Final UPI Settlement.
            </h1>

            <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
              Give players a luxury table-side timer, empower counter staff with
              1-tap controls, and protect your club revenue with an
              anti-skimming Owner Vault.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/signup"
                className="glass-shimmer inline-flex items-center justify-center gap-2 rounded-2xl border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#c99b2e] px-6 py-3.5 text-sm font-bold text-zinc-950 shadow-[0_18px_40px_-12px_rgba(212,175,55,0.45)] transition hover:brightness-105 active:scale-[0.985]"
              >
                Create Club Account (7-Day Trial)
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/login"
                className="liquid-glass inline-flex items-center justify-center gap-2 rounded-2xl border-emerald-400/35 bg-emerald-500/15 px-6 py-3.5 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/25 active:scale-[0.985]"
              >
                <Users className="h-4 w-4 text-emerald-300" />
                Owner & Staff Login
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-xs text-zinc-300">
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

        {/* Feature Grid */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 px-1">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#f3d59b]">
                Built for Modern Cue Lounges
              </p>
              <h2 className="font-luxury text-2xl font-semibold text-white">
                Everything Your Club Needs
              </h2>
            </div>
            <Link
              href="/t"
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-white/10"
            >
              <Split className="h-3.5 w-3.5" />
              Preview Player Table View →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <article
                  key={f.title}
                  className="liquid-glass rounded-[1.75rem] p-5 space-y-3 transition hover:-translate-y-0.5"
                >
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border ${f.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-base font-bold tracking-tight text-white">
                    {f.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-zinc-300">
                    {f.desc}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 3-Step Onboarding */}
        <section className="liquid-glass rounded-[2rem] p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-300">
              Quick Setup
            </p>
            <h2 className="font-luxury text-2xl font-semibold text-white">
              Go Live in 3 Simple Steps
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 text-xs">
            {[
              {
                step: "01",
                title: "Register Your Club",
                desc: "Enter your club name, UPI ID, owner password, and 4-digit Staff & Owner PINs on the signup page.",
              },
              {
                step: "02",
                title: "Print Table QR Codes",
                desc: "Open your club QR standees page, print one card per table, and place them beside each baize.",
              },
              {
                step: "03",
                title: "Monitor Live Revenue",
                desc: "Log in anytime from your phone via /login to check live timers, shift handovers, and daily earnings.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="liquid-glass-subtle rounded-2xl p-4 space-y-2"
              >
                <span className="inline-block font-mono text-xs font-bold text-[#f3d59b]">
                  STEP {item.step}
                </span>
                <h3 className="text-sm font-bold text-white">{item.title}</h3>
                <p className="leading-relaxed text-zinc-300">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <p className="text-xs text-zinc-300">
              Ready to onboard your snooker or pool club?
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/login"
                className="liquid-pill rounded-xl px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
              >
                Existing Client Login
              </Link>
              <Link
                href="/signup"
                className="rounded-xl border border-emerald-300/40 bg-emerald-500/25 px-4 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-500/35"
              >
                Start 7-Day Free Trial →
              </Link>
            </div>
          </div>
        </section>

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
