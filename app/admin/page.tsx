"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Crown,
  KeyRound,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Users,
} from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";

type AdminClubRow = {
  id: string;
  name: string;
  slug: string;
  upiId: string;
  createdAt: string;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerPhone: string | null;
  hasPassword: boolean;
  tableCount: number;
  activeTables: number;
  totalSessions: number;
  paidRevenue: number;
  subscription: {
    planStatus: "trial" | "active" | "expired" | "suspended";
    trialEndsAt: string;
    daysLeft: number;
    isActiveOrTrial: boolean;
  };
};

type SupportTicketRow = {
  id: string;
  clubId: string;
  clubName: string;
  slug: string;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerPhone: string | null;
  type: "feedback" | "issue";
  subject: string;
  message: string;
  status: string;
  createdAt: string;
};

type AdminOverview = {
  platformSettings: {
    allowPublicSignup: boolean;
    signupInviteCode: string | null;
    supportWhatsapp: string | null;
    supportEmail: string | null;
  };
  clubs: AdminClubRow[];
  supportTickets: SupportTicketRow[];
};

const STORAGE_KEY = "framely_super_admin_key";

export default function SuperAdminPage() {
  const [adminKey, setAdminKey] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const keyInputRef = useRef<HTMLInputElement>(null);
  const [authError, setAuthError] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [restoring, setRestoring] = useState(true);

  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyClubId, setBusyClubId] = useState<string | null>(null);

  // Platform settings editor
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [supportWhatsappInput, setSupportWhatsappInput] = useState("");
  const [supportEmailInput, setSupportEmailInput] = useState("");
  const [savingPlatform, setSavingPlatform] = useState(false);

  // Reset modal
  const [resetClub, setResetClub] = useState<AdminClubRow | null>(null);
  const [newStaffPin, setNewStaffPin] = useState("");
  const [newOwnerPin, setNewOwnerPin] = useState("");
  const [newOwnerPassword, setNewOwnerPassword] = useState("");
  const [savingReset, setSavingReset] = useState(false);

  const loadAdmin = useCallback(async (key: string): Promise<boolean> => {
    setLoading(true);
    try {
      const { ok, status, data: resData } = await fetchJson<AdminOverview>(
        "/api/admin/clubs",
        {
          headers: { "x-admin-key": key },
          cache: "no-store",
        }
      );

      if (status === 401 || status === 429) {
        if (status === 401) {
          sessionStorage.removeItem(STORAGE_KEY);
          setAdminKey(null);
          setKeyInput("");
        }
        setAuthError(
          resData.error ||
            (status === 429
              ? "Too many attempts. Please wait."
              : "Wrong Super Admin key.")
        );
        setTimeout(() => keyInputRef.current?.focus(), 0);
        return false;
      }

      if (!ok) {
        const msg = resData.error || "Failed to load Super Admin data";
        setActionError(msg);
        setAuthError(msg);
        return false;
      }

      setData(resData);
      setInviteCodeInput(resData.platformSettings.signupInviteCode ?? "");
      setSupportWhatsappInput(resData.platformSettings.supportWhatsapp ?? "");
      setSupportEmailInput(resData.platformSettings.supportEmail ?? "");
      setAuthError("");
      setActionError("");
      return true;
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load Super Admin data";
      setActionError(msg);
      setAuthError(msg);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const init = setTimeout(() => {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (!saved) {
        setRestoring(false);
        return;
      }
      void loadAdmin(saved).then((verified) => {
        if (cancelled) return;
        if (verified) {
          setAdminKey(saved);
        }
        setRestoring(false);
      });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(init);
    };
  }, [loadAdmin]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = keyInput.trim();
    if (!cleaned) return;
    setUnlocking(true);
    setAuthError("");
    const verified = await loadAdmin(cleaned);
    if (verified) {
      sessionStorage.setItem(STORAGE_KEY, cleaned);
      setAdminKey(cleaned);
    }
    setUnlocking(false);
  }

  async function patchAdmin(payload: Record<string, unknown>, successMsg: string) {
    if (!adminKey) return;
    setActionError("");
    setNotice("");
    const { ok, data: resData } = await fetchJson("/api/admin/clubs", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey,
      },
      body: JSON.stringify(payload),
    });
    if (!ok) {
      setActionError(resData.error || "Update failed");
      return false;
    }
    setNotice(successMsg);
    await loadAdmin(adminKey);
    return true;
  }

  async function handleClubPlan(
    clubId: string,
    payload: { planStatus?: string; extendDays?: number },
    msg: string
  ) {
    setBusyClubId(clubId);
    await patchAdmin({ clubId, ...payload }, msg);
    setBusyClubId(null);
  }

  async function handleSavePlatform(allowPublicSignup?: boolean) {
    setSavingPlatform(true);
    await patchAdmin(
      {
        ...(typeof allowPublicSignup === "boolean"
          ? { allowPublicSignup }
          : {}),
        signupInviteCode: inviteCodeInput.trim() || null,
        supportWhatsapp: supportWhatsappInput.trim() || null,
        supportEmail: supportEmailInput.trim() || null,
      },
      "Platform & support contact settings updated."
    );
    setSavingPlatform(false);
  }

  async function handleSaveReset(e: React.FormEvent) {
    e.preventDefault();
    if (!resetClub) return;
    setSavingReset(true);
    const ok = await patchAdmin(
      {
        clubId: resetClub.id,
        ...(newStaffPin.length === 4 ? { workerPin: newStaffPin } : {}),
        ...(newOwnerPin.length === 4 ? { ownerPin: newOwnerPin } : {}),
        ...(newOwnerPassword.length >= 6
          ? { ownerPassword: newOwnerPassword }
          : {}),
      },
      `Credentials updated for ${resetClub.name}.`
    );
    setSavingReset(false);
    if (ok) {
      setResetClub(null);
      setNewStaffPin("");
      setNewOwnerPin("");
      setNewOwnerPassword("");
    }
  }

  if (restoring && !adminKey) {
    return (
      <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden p-6 text-white">
        <div className="luxury-vault flex items-center gap-3 rounded-2xl px-6 py-4 text-sm text-zinc-200 animate-fade-up">
          <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
          <span>Opening Super Admin…</span>
        </div>
      </main>
    );
  }

  if (!adminKey) {
    return (
      <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden p-6 text-white">
        <form
          onSubmit={handleUnlock}
          className="luxury-vault w-full max-w-sm space-y-5 rounded-[2rem] p-7 animate-fade-up"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-200">
              <Crown className="h-3.5 w-3.5" />
              Platform Creator
            </span>
            <Link
              href="/console"
              className="text-xs text-zinc-400 hover:text-white"
            >
              Console →
            </Link>
          </div>

          <div>
            <h1 className="font-luxury text-2xl font-semibold">
              Framely Super Admin
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Enter your private `SUPER_ADMIN_KEY` to manage clubs, plans, and
              onboarding.
            </p>
          </div>

          <input
            ref={keyInputRef}
            type="password"
            required
            autoFocus
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Enter Super Admin key"
            className="liquid-glass-subtle w-full rounded-2xl px-4 py-3 text-sm text-white outline-none focus:border-amber-400/60"
          />

          {authError && (
            <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={unlocking}
            className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-[#f3d59b]/50 bg-gradient-to-r from-[#d4af37] to-[#c99b2e] py-3.5 text-sm font-bold text-zinc-950 disabled:opacity-50"
          >
            {unlocking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Unlock className="h-4 w-4" />
            )}
            Unlock Super Admin
          </button>
        </form>
      </main>
    );
  }

  const clubs = data?.clubs ?? [];
  const activeCount = clubs.filter(
    (c) => c.subscription.planStatus === "active"
  ).length;
  const trialCount = clubs.filter(
    (c) => c.subscription.planStatus === "trial"
  ).length;
  const lockedCount = clubs.filter(
    (c) => !c.subscription.isActiveOrTrial
  ).length;
  const totalTables = clubs.reduce((sum, c) => sum + c.tableCount, 0);

  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-hidden px-4 py-6 text-white sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6 animate-fade-up">
        <header className="luxury-vault flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#f3d59b]/45 bg-amber-500/20 text-[#f3d59b]">
              <Crown className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f3d59b]">
                Framely Platform Control
              </p>
              <h1 className="font-luxury text-xl font-semibold sm:text-2xl">
                Super Admin Console
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/console"
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Console Hub
            </Link>
            <button
              type="button"
              onClick={() => adminKey && void loadAdmin(adminKey)}
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem(STORAGE_KEY);
                setAdminKey(null);
              }}
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/15"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock
            </button>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="liquid-glass rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Total Clubs
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{clubs.length}</p>
            <p className="text-[11px] text-zinc-400">{totalTables} tables</p>
          </div>
          <div className="liquid-glass rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Active Paid
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-300 tabular-nums">
              {activeCount}
            </p>
          </div>
          <div className="liquid-glass rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              In Trial
            </p>
            <p className="mt-1 text-2xl font-bold text-amber-300 tabular-nums">
              {trialCount}
            </p>
          </div>
          <div className="liquid-glass rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Expired / Suspended
            </p>
            <p className="mt-1 text-2xl font-bold text-rose-300 tabular-nums">
              {lockedCount}
            </p>
          </div>
        </section>

        {/* Platform Signup Gate */}
        <section className="liquid-glass rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-white">
                New Club Onboarding Control (`/signup`)
              </h2>
              <p className="text-xs text-zinc-400">
                Choose whether anyone can register a club or require an invite
                code from you.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                data?.platformSettings.allowPublicSignup
                  ? "bg-emerald-500/20 text-emerald-200"
                  : "bg-amber-500/20 text-amber-200"
              }`}
            >
              {data?.platformSettings.allowPublicSignup
                ? "Open Public Signup"
                : "Invite-Only Mode"}
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={supportWhatsappInput}
              onChange={(e) => setSupportWhatsappInput(e.target.value)}
              placeholder="Support WhatsApp (e.g. 919876543210)"
              className="liquid-glass-subtle rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-amber-400/60"
            />
            <input
              type="email"
              value={supportEmailInput}
              onChange={(e) => setSupportEmailInput(e.target.value)}
              placeholder="Support Email (e.g. support@framely.in)"
              className="liquid-glass-subtle rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-amber-400/60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={inviteCodeInput}
              onChange={(e) => setInviteCodeInput(e.target.value)}
              placeholder="Optional invite code (e.g. FRAMELYVIP)"
              className="liquid-glass-subtle min-w-[220px] flex-1 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-amber-400/60"
            />
            <button
              type="button"
              disabled={savingPlatform}
              onClick={() => handleSavePlatform()}
              className="rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/30 disabled:opacity-50"
            >
              Save Support Contact
            </button>
            <button
              type="button"
              disabled={savingPlatform}
              onClick={() => handleSavePlatform(true)}
              className="rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
            >
              Allow Open Signup
            </button>
            <button
              type="button"
              disabled={savingPlatform}
              onClick={() => handleSavePlatform(false)}
              className="rounded-xl border border-amber-400/40 bg-amber-500/20 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
            >
              Set Invite-Only
            </button>
          </div>
        </section>

        {(data?.supportTickets?.length ?? 0) > 0 && (
          <section className="liquid-glass rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">
                Club Feedback & Issue Reports ({data?.supportTickets.length})
              </h2>
            </div>
            <div className="space-y-2.5">
              {data?.supportTickets.map((t) => (
                <div
                  key={t.id}
                  className="liquid-glass-subtle rounded-2xl p-4 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          t.type === "issue"
                            ? "bg-rose-500/25 text-rose-200"
                            : "bg-sky-500/20 text-sky-200"
                        }`}
                      >
                        {t.type}
                      </span>
                      <span className="font-semibold text-sm text-white">
                        {t.subject}
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400">
                      {t.clubName} ({t.slug}) ·{" "}
                      {new Date(t.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-200 whitespace-pre-wrap">
                    {t.message}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Owner: {t.ownerName || "—"}
                    {t.ownerEmail ? ` · ${t.ownerEmail}` : ""}
                    {t.ownerPhone ? ` · ${t.ownerPhone}` : ""}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {actionError && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-400/35 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <section className="space-y-3">
          {clubs.map((c) => {
            const busy = busyClubId === c.id;
            const status = c.subscription.planStatus;
            return (
              <article
                key={c.id}
                className={`liquid-glass rounded-3xl p-5 space-y-4 ${
                  !c.subscription.isActiveOrTrial
                    ? "border-rose-400/35 bg-rose-500/5"
                    : ""
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-white">{c.name}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          status === "active"
                            ? "bg-emerald-500/20 text-emerald-200"
                            : status === "trial"
                            ? "bg-amber-500/20 text-amber-200"
                            : "bg-rose-500/25 text-rose-200"
                        }`}
                      >
                        {status}
                        {status === "trial"
                          ? ` · ${c.subscription.daysLeft}d left`
                          : ""}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-zinc-400">
                      slug: {c.slug} · UPI: {c.upiId}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-300">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-zinc-400" />
                        Owner: {c.ownerName || "Legacy / Default"}
                      </span>
                      {c.ownerEmail && <span>{c.ownerEmail}</span>}
                      {c.ownerPhone && <span>{c.ownerPhone}</span>}
                      <span className="text-zinc-400">
                        Password: {c.hasPassword ? "Set ✓" : "Not set"}
                      </span>
                    </p>
                  </div>

                  <div className="text-right text-xs tabular-nums">
                    <p className="font-bold text-emerald-300 text-base">
                      ₹{c.paidRevenue.toFixed(2)}
                    </p>
                    <p className="text-zinc-400">
                      {c.tableCount} tables ({c.activeTables} live) ·{" "}
                      {c.totalSessions} sessions
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <Link
                      href={`/c/${c.slug}/owner`}
                      className="liquid-pill rounded-lg px-2.5 py-1 text-zinc-200 hover:bg-white/10"
                    >
                      Owner Vault →
                    </Link>
                    <Link
                      href={`/c/${c.slug}/staff`}
                      className="liquid-pill rounded-lg px-2.5 py-1 text-zinc-200 hover:bg-white/10"
                    >
                      Staff →
                    </Link>
                    <Link
                      href={`/c/${c.slug}/t`}
                      className="liquid-pill rounded-lg px-2.5 py-1 text-zinc-200 hover:bg-white/10"
                    >
                      Lobby →
                    </Link>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleClubPlan(
                          c.id,
                          { planStatus: "active" },
                          `${c.name} marked Active Paid.`
                        )
                      }
                      className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
                    >
                      Activate Paid
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleClubPlan(
                          c.id,
                          { planStatus: "trial", extendDays: 7 },
                          `${c.name} trial extended +7 days.`
                        )
                      }
                      className="rounded-lg bg-amber-500/20 px-3 py-1.5 text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
                    >
                      +7d Trial
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleClubPlan(
                          c.id,
                          { planStatus: "suspended" },
                          `${c.name} suspended.`
                        )
                      }
                      className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
                    >
                      Suspend
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setResetClub(c);
                        setNewStaffPin("");
                        setNewOwnerPin("");
                        setNewOwnerPassword("");
                      }}
                      className="liquid-pill inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-zinc-200 hover:bg-white/10"
                    >
                      <KeyRound className="h-3 w-3" />
                      Reset PIN / Pass
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>

      {resetClub && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={() => setResetClub(null)}
        >
          <form
            onSubmit={handleSaveReset}
            onClick={(e) => e.stopPropagation()}
            className="luxury-vault w-full max-w-sm space-y-4 rounded-[2rem] p-6"
          >
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
                Reset Club Credentials
              </p>
              <h2 className="font-luxury text-xl font-semibold text-white">
                {resetClub.name}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-300">New Staff PIN (optional)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={newStaffPin}
                  onChange={(e) =>
                    setNewStaffPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="4 digits"
                  className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-center font-mono text-base tracking-[0.3em] text-white outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-zinc-300">New Owner PIN (optional)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={newOwnerPin}
                  onChange={(e) =>
                    setNewOwnerPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="4 digits"
                  className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-center font-mono text-base tracking-[0.3em] text-white outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-zinc-300">
                New Owner Login Password (optional, min 6 chars)
              </span>
              <input
                type="text"
                minLength={6}
                value={newOwnerPassword}
                onChange={(e) => setNewOwnerPassword(e.target.value)}
                placeholder="Leave blank to keep unchanged"
                className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
              />
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setResetClub(null)}
                className="liquid-pill flex-1 rounded-xl py-2.5 text-xs font-semibold text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingReset}
                className="glass-shimmer flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#c99b2e] py-2.5 text-xs font-bold text-zinc-950 disabled:opacity-50"
              >
                {savingReset ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                Save Reset
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
