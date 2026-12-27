"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Crown, Loader2, CheckCircle2, ArrowLeft, Sparkles, Lock } from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";

type SignupResult = {
  club: { id: string; name: string; slug: string };
  trialEndsAt: string;
  routes: {
    lobby: string;
    staff: string;
    owner: string;
    tv: string;
    leaderboard: string;
  };
};

export default function ClubSignupPage() {
  const [clubName, setClubName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerContact, setOwnerContact] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [upiId, setUpiId] = useState("");
  const [workerPin, setWorkerPin] = useState("");
  const [ownerPin, setOwnerPin] = useState("");
  const [tableCount, setTableCount] = useState("2");
  const [hourlyRate, setHourlyRate] = useState("140");
  const [allowPublicSignup, setAllowPublicSignup] = useState(true);
  const [requiresInviteCode, setRequiresInviteCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SignupResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchJson<{
      allowPublicSignup?: boolean;
      requiresInviteCode?: boolean;
    }>("/api/auth/login", { cache: "no-store" }).then(({ ok, data }) => {
      if (cancelled || !ok) return;
      if (typeof data.allowPublicSignup === "boolean") {
        setAllowPublicSignup(data.allowPublicSignup);
      }
      if (typeof data.requiresInviteCode === "boolean") {
        setRequiresInviteCode(data.requiresInviteCode);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { ok, data } = await fetchJson<SignupResult>("/api/clubs/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clubName,
          ownerName,
          ownerContact,
          password,
          inviteCode,
          upiId,
          workerPin,
          ownerPin,
          tableCount: Number(tableCount),
          hourlyRate: Number(hourlyRate),
        }),
      });
      if (!ok) {
        setError(data.error || "Failed to create club");
        return;
      }
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create club");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 text-white sm:px-6">
      <div className="w-full max-w-md space-y-5 animate-fade-up">
        <div className="flex items-center justify-between">
          <Link
            href="/console"
            className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Console Hub
          </Link>
          <span className="brass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-[#f8e6bd]">
            <Sparkles className="h-3 w-3 text-[#d4af37]" />
            7-Day Free Trial
          </span>
        </div>

        {result ? (
          <section className="luxury-vault space-y-5 rounded-[2rem] p-6">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
                  Club Activated
                </p>
                <h1 className="font-luxury text-2xl font-semibold">
                  {result.club.name}
                </h1>
              </div>
            </div>

            <p className="text-xs text-zinc-300">
              Your 7-day free trial is live. Bookmark your dedicated club links below:
            </p>

            <div className="space-y-2 text-xs">
              {[
                { label: "Staff Console", href: result.routes.staff },
                { label: "Owner Vault", href: result.routes.owner },
                { label: "Player Table Lobby", href: result.routes.lobby },
                { label: "TV Wall Display", href: result.routes.tv },
                { label: "Live Leaderboard", href: result.routes.leaderboard },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="liquid-glass-subtle flex items-center justify-between rounded-xl px-4 py-3 font-semibold text-white transition hover:border-emerald-400/40"
                >
                  <span>{item.label}</span>
                  <span className="font-mono text-[11px] text-emerald-300">
                    {item.href} →
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="luxury-vault space-y-4 rounded-[2rem] p-6"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#f3d59b]/40 bg-emerald-600/30">
                <Crown className="h-5 w-5 text-[#f3d59b]" />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f3d59b]">
                  Framely SaaS Onboarding
                </p>
                <h1 className="font-luxury text-2xl font-semibold">
                  Launch Your Club
                </h1>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              {(!allowPublicSignup || requiresInviteCode) && (
                <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                    <Lock className="h-3.5 w-3.5" />
                    {allowPublicSignup
                      ? "Invite Code Required"
                      : "Invite-Only Registration"}
                  </div>
                  <input
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="Enter Framely invite code"
                    className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-amber-400/60"
                  />
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-zinc-300">Club Name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="Royal Cue Lounge"
                  className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#f3d59b]/60"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-zinc-300">Owner Full Name</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Rahul Sharma"
                    className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#f3d59b]/60"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-300">Owner Email or Mobile</span>
                  <input
                    type="text"
                    required
                    value={ownerContact}
                    onChange={(e) => setOwnerContact(e.target.value)}
                    placeholder="owner@club.com / 9876543210"
                    className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#f3d59b]/60"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-zinc-300">
                  Owner Login Password (min 6 characters)
                </span>
                <input
                  type="password"
                  required
                  minLength={6}
                  maxLength={100}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Used to sign in at /login"
                  className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#f3d59b]/60"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-zinc-300">Club UPI ID</span>
                <input
                  type="text"
                  required
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourclub@okaxis"
                  className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 font-mono text-sm text-white outline-none focus:border-[#f3d59b]/60"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-zinc-300">Staff PIN (4 digits)</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    required
                    value={workerPin}
                    onChange={(e) =>
                      setWorkerPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    placeholder="2728"
                    className="liquid-glass-subtle w-full rounded-xl px-3 py-2.5 text-center font-mono text-base tracking-[0.35em] text-white outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-300">Owner PIN (4 digits)</span>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    required
                    value={ownerPin}
                    onChange={(e) =>
                      setOwnerPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                    placeholder="9090"
                    className="liquid-glass-subtle w-full rounded-xl px-3 py-2.5 text-center font-mono text-base tracking-[0.35em] text-white outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-zinc-300">Initial Tables</span>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    required
                    value={tableCount}
                    onChange={(e) => setTableCount(e.target.value)}
                    className="liquid-glass-subtle w-full rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-300">Hourly Rate (₹)</span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(e.target.value)}
                    className="liquid-glass-subtle w-full rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  />
                </label>
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-[#f3d59b]/50 bg-gradient-to-r from-emerald-600 to-teal-500 py-3.5 text-sm font-bold text-white shadow-lg disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Club & Start 7-Day Trial
            </button>

            <p className="text-center text-[11px] text-zinc-400">
              Already launched your club?{" "}
              <Link href="/login" className="font-semibold text-[#f3d59b] hover:underline">
                Sign in at /login →
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
