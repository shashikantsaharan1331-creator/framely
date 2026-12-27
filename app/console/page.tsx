import Link from "next/link";
import {
  ShieldCheck,
  Printer,
  Timer,
  ArrowRight,
  QrCode,
  Sparkles,
  Tv,
  Trophy,
  PlusCircle,
} from "lucide-react";

export default function ManagementConsoleHubPage() {
  return (
    <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 text-white sm:px-6">
      <div className="relative w-full max-w-4xl space-y-6 animate-fade-up">
        <section className="liquid-glass rounded-[2rem] p-7 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span
                className="relative flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-gradient-to-br from-emerald-500 via-emerald-700 to-emerald-950 shadow-lg"
                aria-hidden="true"
              >
                <span className="h-4.5 w-4.5 rounded-full bg-white/90 text-[11px] font-black leading-[18px] text-emerald-950 text-center">
                  8
                </span>
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300">
                  Club Management Portal
                </p>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Framely Operations Hub
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/login"
                className="liquid-pill inline-flex items-center gap-1.5 rounded-full border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Owner & Staff Login
              </Link>
              <Link
                href="/signup"
                className="liquid-pill inline-flex items-center gap-1.5 rounded-full border-amber-400/35 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Onboard New Club (7-Day Trial)
              </Link>
            </div>
          </div>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-zinc-300">
            Dedicated portal for club owners and counter staff. Players never
            see this console—they scan table QRs directly into the luxury player
            lounge.
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <Link
            href="/staff"
            className="liquid-glass group flex flex-col justify-between rounded-[1.75rem] border-emerald-400/25 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/50"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/20 text-emerald-300">
                  <Timer className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-zinc-500 transition-transform group-hover:translate-x-1 group-hover:text-emerald-300" />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight">
                  Staff Console
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Start, pause, resume, stop, settle Cash/UPI, and close shifts.
                </p>
              </div>
            </div>
            <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              Worker PIN · /staff
            </p>
          </Link>

          <Link
            href="/owner"
            className="liquid-glass group flex flex-col justify-between rounded-[1.75rem] border-amber-400/25 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-amber-400/50"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/20 text-amber-300">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-zinc-500 transition-transform group-hover:translate-x-1 group-hover:text-amber-300" />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight">Owner Vault</h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Revenue, pricing rules, shift reconciliation, WhatsApp blasts &
                  audit log.
                </p>
              </div>
            </div>
            <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              Owner PIN · /owner
            </p>
          </Link>

          <Link
            href="/staff/qr"
            className="liquid-glass group flex flex-col justify-between rounded-[1.75rem] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-white/25"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-zinc-200">
                  <Printer className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 text-zinc-500 transition-transform group-hover:translate-x-1 group-hover:text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight">
                  Print Table QRs
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  Generate and print table-side QR standees for player check-in.
                </p>
              </div>
            </div>
            <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
              QR Standees · /staff/qr
            </p>
          </Link>
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          <Link
            href="/t"
            className="liquid-glass-subtle flex items-center justify-between rounded-2xl px-4 py-3 text-xs transition hover:border-emerald-400/35"
          >
            <span className="flex items-center gap-2 font-semibold text-zinc-100">
              <QrCode className="h-4 w-4 text-emerald-400" />
              Player Table Lounge
            </span>
            <span className="text-emerald-300">/t →</span>
          </Link>

          <Link
            href="/tv"
            className="liquid-glass-subtle flex items-center justify-between rounded-2xl px-4 py-3 text-xs transition hover:border-sky-400/35"
          >
            <span className="flex items-center gap-2 font-semibold text-zinc-100">
              <Tv className="h-4 w-4 text-sky-400" />
              TV Big-Screen Mode
            </span>
            <span className="text-sky-300">/tv →</span>
          </Link>

          <Link
            href="/leaderboard"
            className="liquid-glass-subtle flex items-center justify-between rounded-2xl px-4 py-3 text-xs transition hover:border-[#f3d59b]/35"
          >
            <span className="flex items-center gap-2 font-semibold text-zinc-100">
              <Trophy className="h-4 w-4 text-[#d4af37]" />
              Live Leaderboard
            </span>
            <span className="text-[#f3d59b]">/leaderboard →</span>
          </Link>
        </section>

        <footer className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Installable PWA — Share → Add to Home Screen on iPhone or Android.
          </span>
          <Link href="/admin" className="font-mono text-amber-300 hover:underline">
            Super Admin (/admin) →
          </Link>
        </footer>
      </div>
    </main>
  );
}
