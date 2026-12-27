"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Users,
} from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";

type OwnerLoginClub = {
  id: string;
  name: string;
  slug: string;
  ownerToken: string;
  ownerRoute: string;
  staffRoute: string;
  qrRoute: string;
};

export default function ClubLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"owner" | "staff">("owner");
  const [allowPublicSignup, setAllowPublicSignup] = useState(true);

  // Owner login state
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [ownedClubs, setOwnedClubs] = useState<OwnerLoginClub[] | null>(null);

  // Staff login state (empty until staff enters club name)
  const [selectedClubKey, setSelectedClubKey] = useState("");
  const [staffPin, setStaffPin] = useState("");
  const [staffLocked, setStaffLocked] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void fetchJson<{
      allowPublicSignup?: boolean;
    }>("/api/auth/login", { cache: "no-store" }).then(({ ok, data }) => {
      if (cancelled || !ok) return;
      if (typeof data.allowPublicSignup === "boolean") {
        setAllowPublicSignup(data.allowPublicSignup);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleOwnerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { ok, data } = await fetchJson<{
        clubs?: OwnerLoginClub[];
        route?: string;
      }>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "owner",
          identifier: identifier.trim(),
          password,
        }),
      });
      if (!ok || !data.clubs?.length) {
        setError(data.error || "Sign in failed");
        return;
      }

      for (const c of data.clubs) {
        sessionStorage.setItem(`framely_owner_token_${c.slug}`, c.ownerToken);
      }

      if (data.clubs.length === 1) {
        router.push(data.clubs[0].ownerRoute);
        return;
      }
      setOwnedClubs(data.clubs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleStaffSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedClub = selectedClubKey.trim();
    const cleaned = staffPin.replace(/\D/g, "").slice(0, 4);
    if (!cleanedClub) {
      setError("Enter your club name first.");
      return;
    }
    if (cleaned.length !== 4) {
      setError(
        staffLocked
          ? "Enter the 4-digit Owner PIN to unlock the Staff Vault."
          : "Enter your 4-digit Staff PIN."
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { ok, status, data } = await fetchJson<{
        club?: { slug: string };
        route?: string;
        staffLocked?: boolean;
      }>("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "staff",
          clubKey: cleanedClub,
          pin: cleaned,
        }),
      });
      if (!ok || !data.club) {
        setStaffPin("");
        if (status === 423 || data.staffLocked) {
          setStaffLocked(true);
        }
        setError(data.error || "Wrong PIN");
        return;
      }
      setStaffLocked(false);
      sessionStorage.setItem(`framely_staff_pin_${data.club.slug}`, cleaned);
      router.push(data.route || `/c/${data.club.slug}/staff`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Staff sign in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12 text-white sm:px-8">
      <div className="w-full max-w-md space-y-6 animate-fade-up">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
          {allowPublicSignup && (
            <Link
              href="/signup"
              className="brass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-[#f8e6bd] hover:brightness-110"
            >
              Launch New Club →
            </Link>
          )}
        </div>

        {ownedClubs ? (
          <section className="luxury-vault space-y-4 rounded-[2rem] p-6">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
                Signed In
              </p>
              <h1 className="font-luxury text-2xl font-semibold">
                Select Your Club
              </h1>
            </div>
            <div className="space-y-2.5">
              {ownedClubs.map((c) => (
                <Link
                  key={c.id}
                  href={c.ownerRoute}
                  className="liquid-glass-subtle flex items-center justify-between rounded-2xl px-4 py-3.5 transition hover:border-amber-400/50"
                >
                  <div>
                    <p className="font-semibold text-white">{c.name}</p>
                    <p className="font-mono text-[11px] text-zinc-400">
                      /{c.slug}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#f3d59b]" />
                </Link>
              ))}
            </div>
          </section>
        ) : (
          <section className="luxury-vault space-y-6 rounded-[2.25rem] p-7 sm:p-9">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#f3d59b]/40 bg-emerald-600/30">
                <Lock className="h-5 w-5 text-[#f3d59b]" />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f3d59b]">
                  Framely Portal
                </p>
                <h1 className="font-luxury text-2xl font-semibold">
                  Club Sign In
                </h1>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-black/30 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode("owner");
                  setError("");
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 transition ${
                  mode === "owner"
                    ? "bg-gradient-to-r from-[#d4af37] to-[#e5c158] text-zinc-950 shadow"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <Crown className="h-3.5 w-3.5" />
                Business Owner
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("staff");
                  setError("");
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 transition ${
                  mode === "staff"
                    ? "bg-gradient-to-r from-emerald-500 to-teal-400 text-emerald-950 shadow"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Counter Staff
              </button>
            </div>

            {mode === "owner" ? (
              <form onSubmit={handleOwnerSubmit} className="space-y-3.5 text-xs">
                <label className="block space-y-1">
                  <span className="text-zinc-300">
                    Registered Email, Mobile, or Club Slug
                  </span>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="owner@club.com or 9876543210"
                    className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#f3d59b]/60"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-zinc-300">Owner Password</span>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#f3d59b]/60"
                  />
                </label>

                {error && (
                  <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-[#f3d59b]/50 bg-gradient-to-r from-[#d4af37] to-[#c99b2e] py-3.5 text-sm font-bold text-zinc-950 disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  Sign In to Owner Vault
                </button>
              </form>
            ) : (
              <form onSubmit={handleStaffSubmit} className="space-y-3.5 text-xs">
                <label className="block space-y-1">
                  <span className="text-zinc-300">Club Name or Code</span>
                  <input
                    type="text"
                    required
                    value={selectedClubKey}
                    onChange={(e) => {
                      setSelectedClubKey(e.target.value);
                      setStaffLocked(false);
                      setError("");
                    }}
                    placeholder="Enter club name (e.g. The Snookey Cafe)"
                    className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
                  />
                </label>

                {selectedClubKey.trim().length > 0 && (
                  <div className="space-y-3 animate-fade-up">
                    {staffLocked && (
                      <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100">
                        Staff PIN locked after 10 wrong attempts. Enter the{" "}
                        <strong className="text-white">4-digit Owner PIN</strong>{" "}
                        below to reopen the Staff Vault.
                      </div>
                    )}

                    <label className="block space-y-1">
                      <span className="text-zinc-300">
                        {staffLocked
                          ? "4-Digit Owner PIN (Unlock Override)"
                          : "4-Digit Staff PIN (max 10 attempts)"}
                      </span>
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="\d{4}"
                        maxLength={4}
                        required
                        value={staffPin}
                        onChange={(e) =>
                          setStaffPin(
                            e.target.value.replace(/\D/g, "").slice(0, 4)
                          )
                        }
                        placeholder="••••"
                        className={`liquid-glass-subtle w-full rounded-xl px-4 py-3 text-center font-mono text-xl tracking-[0.5em] text-white outline-none ${
                          staffLocked
                            ? "border-amber-400/50 focus:border-amber-400"
                            : "focus:border-emerald-400/60"
                        }`}
                      />
                    </label>
                  </div>
                )}

                {error && (
                  <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy || !selectedClubKey.trim()}
                  className={`glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border py-3.5 text-sm font-bold disabled:opacity-50 ${
                    staffLocked
                      ? "border-amber-300/50 bg-gradient-to-r from-amber-400 to-orange-400 text-zinc-950"
                      : "border-emerald-300/40 bg-gradient-to-r from-emerald-500 to-teal-400 text-emerald-950"
                  }`}
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  {staffLocked
                    ? "Unlock Staff Vault with Owner PIN"
                    : "Open Counter Staff Console"}
                </button>
              </form>
            )}

            <div className="border-t border-white/10 pt-3 text-center text-[11px] text-zinc-400">
              Platform creator?{" "}
              <Link href="/admin" className="text-[#f3d59b] hover:underline">
                Open Super Admin →
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
