"use client";

import { Suspense as _Suspense } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  Clock,
  Play,
  Square,
  CheckCircle2,
  Sparkles,
  IndianRupee,
  Loader2,
  Smartphone,
  ChevronDown,
  X,
  ShieldAlert,
  Lock,
  User,
  Phone,
  Crown,
  PauseCircle,
  Users,
  MessageCircle,
  Trophy,
  Split,
} from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";
import { calculateHourlyBill, type PricingRules } from "@/lib/billing";
import {
  buildWhatsAppBillReceipt,
  calculateSplitShares,
  isValidOptionalPhone,
  sanitizePhoneInput,
  toWhatsAppDigits,
} from "@/lib/player-info";
import { buildLockedUpiLink } from "@/lib/upi";
import type { PaymentVerificationState } from "@/lib/payment-state";
import {
  TableSelectorList,
  type PublicTableItem,
} from "@/components/table-selector-list";

const PLAYER_PROFILE_STORAGE_KEY = "framely_player_profile";

type TableData = {
  id: string;
  club_id?: string;
  club_slug?: string | null;
  label: string;
  rate_per_min: number;
  status: "idle" | "running" | "stop_requested";
  pricing?: PricingRules | null;
  clubs: { name: string; upi_id: string };
};

type SessionData = {
  id: string;
  started_at: string;
  stopped_at: string | null;
  amount_due: number | null;
  status: "running" | "stop_requested" | "paid" | "cancelled";
  player_name?: string | null;
  player_phone?: string | null;
  player_count?: number;
  is_paused?: boolean;
  paused_at?: string | null;
  total_paused_sec?: number;
  pause_reason?: string | null;
  pause_requested?: boolean;
  pause_request_reason?: string | null;
  payment_verification?: PaymentVerificationState;
};

function formatClockTime(iso?: string) {
  if (!iso) return "--:--";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function PlayerTablePageInner() {
  const { tableID } = useParams<{ tableID: string }>();
  const router = useRouter();
  const tableId = tableID;
  const [table, setTable] = useState<TableData | null>(null);
  const [session, setSession] = useState<SessionData | null>(null);
  const [offsetMs, setOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Player Check-In state
  const [playerName, setPlayerName] = useState("");
  const [playerPhone, setPlayerPhone] = useState("");
  const [playerCount, setPlayerCount] = useState(2);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Split & Loser Pays Billing state
  const [splitCount, setSplitCount] = useState(1);
  const [activeShareIdx, setActiveShareIdx] = useState(0);
  const [loserName, setLoserName] = useState("");

  // Player <-> Staff Payment Verification state
  const [paymentRef, setPaymentRef] = useState("");
  const [claimingPay, setClaimingPay] = useState(false);
  const [verifiedBanner, setVerifiedBanner] = useState(false);
  const wasClaimedRef = useRef(false);
  const loadSeqRef = useRef(0);

  // Animated Table Selector Sheet state
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [allTables, setAllTables] = useState<PublicTableItem[]>([]);
  const [selectorLoading, setSelectorLoading] = useState(false);
  const [selectorError, setSelectorError] = useState("");

  // Player Pause Request Modal state
  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [pauseReasonInput, setPauseReasonInput] = useState("Short break");

  // In-page Live Leaderboard Sheet state (keeps player on main QR page with no back nav)
  const [leaderOpen, setLeaderOpen] = useState(false);
  const [leaderRows, setLeaderRows] = useState<
    Array<{ key: string; name: string; frames: number; totalMinutes: number }>
  >([]);
  const [leaderLoading, setLeaderLoading] = useState(false);

  const tableClubId = table?.club_id;
  const loadTablesList = useCallback(async (showSpinner = false) => {
    if (showSpinner) setSelectorLoading(true);
    try {
      const clubParam = tableClubId
        ? `?clubKey=${encodeURIComponent(tableClubId)}`
        : "";
      const { ok, data } = await fetchJson<{ tables?: PublicTableItem[] }>(
        `/api/tables${clubParam}`,
        { cache: "no-store" }
      );
      if (!ok) throw new Error(data.error || "Failed to load tables");
      setAllTables(data.tables ?? []);
      setSelectorError("");
    } catch (e: unknown) {
      setSelectorError(
        e instanceof Error ? e.message : "Could not load tables"
      );
    } finally {
      if (showSpinner) setSelectorLoading(false);
    }
  }, [tableClubId]);

  useEffect(() => {
    if (!selectorOpen) return;
    const init = setTimeout(() => {
      void loadTablesList(true);
    }, 0);
    const poll = setInterval(() => {
      void loadTablesList(false);
    }, 4000);
    return () => {
      clearTimeout(init);
      clearInterval(poll);
    };
  }, [selectorOpen, loadTablesList]);

  useEffect(() => {
    if (!leaderOpen) return;
    const key = tableClubId || "default";
    const run = setTimeout(async () => {
      setLeaderLoading(true);
      try {
        const { ok, data } = await fetchJson<{
          leaderboard?: Array<{
            key: string;
            name: string;
            frames: number;
            totalMinutes: number;
          }>;
        }>(`/api/clubs/${encodeURIComponent(key)}/board`, {
          cache: "no-store",
        });
        if (ok) setLeaderRows(data.leaderboard ?? []);
      } finally {
        setLeaderLoading(false);
      }
    }, 0);
    return () => clearTimeout(run);
  }, [leaderOpen, tableClubId]);

  const loadData = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    try {
      const { ok, data } = await fetchJson<{
        table: TableData;
        session: SessionData | null;
        serverNow: string;
      }>(`/api/tables/${encodeURIComponent(tableId)}`, { cache: "no-store" });
      if (seq !== loadSeqRef.current) return;
      if (!ok) throw new Error(data.error || "Failed to load table");
      const nextClaimed = Boolean(data.session?.payment_verification?.claimed);
      if (wasClaimedRef.current && !data.session && data.table?.status === "idle") {
        setVerifiedBanner(true);
        setPaymentRef("");
        setLoserName("");
        setSplitCount(1);
      }
      wasClaimedRef.current = nextClaimed;
      setTable(data.table);
      setSession(data.session);
      setOffsetMs(new Date(data.serverNow).getTime() - Date.now());
      setError("");
    } catch (e: unknown) {
      if (seq !== loadSeqRef.current) return;
      setError(e instanceof Error ? e.message : "Error loading table");
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [tableId]);

  useEffect(() => {
    const initial = setTimeout(() => {
      setNowMs(Date.now());
      try {
        const saved = localStorage.getItem(PLAYER_PROFILE_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as { name?: string; phone?: string };
          if (parsed.name) setPlayerName(parsed.name);
          if (parsed.phone) setPlayerPhone(parsed.phone);
        }
      } catch {
        // ignore invalid localStorage
      }
      void loadData();
    }, 0);
    const poll = setInterval(() => {
      void loadData();
    }, 4000);
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearTimeout(initial);
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [loadData]);

  async function startSession(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const cleanedName = playerName.trim();
    const cleanedPhone = playerPhone.trim();

    if (cleanedName.length < 2) {
      setError("Please enter your name (at least 2 characters) to start.");
      setTimeout(() => nameInputRef.current?.focus(), 0);
      return;
    }
    if (!isValidOptionalPhone(cleanedPhone)) {
      setError("Mobile number must be 10–15 digits (or leave it blank).");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const { ok, data } = await fetchJson("/api/sessions/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId,
          playerName: cleanedName,
          playerPhone: cleanedPhone,
          playerCount,
          requirePlayerDetails: true,
        }),
      });
      if (!ok) throw new Error(data.error || "Could not start");
      setVerifiedBanner(false);
      wasClaimedRef.current = false;
      try {
        localStorage.setItem(
          PLAYER_PROFILE_STORAGE_KEY,
          JSON.stringify({ name: cleanedName, phone: cleanedPhone })
        );
      } catch {
        // ignore storage quota errors
      }
      await loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error starting session");
    } finally {
      setBusy(false);
    }
  }

  async function requestStop() {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      const { ok, data } = await fetchJson("/api/sessions/request-stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id }),
      });
      if (!ok) throw new Error(data.error || "Could not request stop");
      await loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error requesting stop");
    } finally {
      setBusy(false);
    }
  }

  async function requestPause(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      const { ok, data } = await fetchJson("/api/sessions/request-pause", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          reason: pauseReasonInput.trim() || "Short break",
        }),
      });
      if (!ok) throw new Error(data.error || "Could not request pause");
      setPauseModalOpen(false);
      await loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error requesting pause");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden px-5 text-zinc-200">
        <div className="luxury-vault flex items-center gap-3 rounded-2xl px-6 py-4 text-sm font-medium text-[#f3d59b]">
          <Loader2 className="h-4 w-4 animate-spin text-[#f3d59b]" />
          Preparing Table Lounge…
        </div>
      </main>
    );
  }

  if (!table) {
    return (
      <main className="snooker-baize-bg flex min-h-screen items-center justify-center p-6 text-center">
        <div className="luxury-vault max-w-sm rounded-3xl p-6 text-red-300">
          {error || "Table not found"}
        </div>
      </main>
    );
  }

  const rate = Number(table.rate_per_min);
  const startMs = session ? new Date(session.started_at).getTime() : 0;
  const isPaused = Boolean(session?.is_paused && !session?.stopped_at);
  const isPauseRequested = Boolean(
    session?.pause_requested && !isPaused && !session?.stopped_at
  );
  const totalPausedSec = session?.total_paused_sec ?? 0;

  const endMs = session?.stopped_at
    ? new Date(session.stopped_at).getTime()
    : nowMs
    ? nowMs + offsetMs
    : 0;
  const rawElapsedSec =
    session && endMs > 0
      ? Math.max(0, Math.floor((endMs - startMs) / 1000))
      : 0;
  const elapsedSec = Math.max(0, rawElapsedSec - totalPausedSec);

  const hh = String(Math.floor(elapsedSec / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");

  const activePlayerCount = session?.player_count ?? playerCount;
  const {
    billedMinutes,
    amountDue: calculatedAmount,
    effectiveHourlyRate,
    isPeakActive,
  } = session
    ? calculateHourlyBill(elapsedSec, rate, {
        rules: table.pricing,
        playerCount: activePlayerCount,
        startedAt: session.started_at,
      })
    : {
        billedMinutes: 0,
        amountDue: 0,
        effectiveHourlyRate: rate,
        isPeakActive: false,
      };

  const minuteProgressPct =
    session && !session.stopped_at ? ((elapsedSec % 60) / 60) * 100 : 100;

  const liveAmount =
    session?.amount_due != null ? Number(session.amount_due) : calculatedAmount;

  const canSwitchTable = table.status === "idle" && !session;
  const splitShares = calculateSplitShares(liveAmount, splitCount);
  const safeShareIdx = Math.min(activeShareIdx, splitShares.length - 1);
  const payableAmount = splitShares[safeShareIdx] ?? liveAmount;

  const upiLink = buildLockedUpiLink({
    upiId: table.clubs.upi_id,
    payeeName: table.clubs.name,
    amount: payableAmount,
    note:
      splitCount > 1
        ? `${table.label} Split ${safeShareIdx + 1}/${splitCount}`
        : loserName.trim()
        ? `${table.label} (${loserName.trim()} pays)`
        : `${table.label} Snooker Bill`,
  });

  const waReceiptText = buildWhatsAppBillReceipt({
    clubName: table.clubs.name,
    tableLabel: table.label,
    playerName: session?.player_name,
    loserName: splitCount === 1 ? loserName : null,
    durationText: `${hh}:${mm}:${ss} (${billedMinutes} min billed)`,
    totalAmount: liveAmount,
    statusLabel: session?.stopped_at ? "Final Bill Ready" : "In Play",
    splitCount,
  });
  const waDigits = toWhatsAppDigits(session?.player_phone);
  const waReceiptUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    waReceiptText
  )}`;

  async function claimPayment(method: "upi" | "cash") {
    if (!session) return;
    setClaimingPay(true);
    setError("");
    try {
      const { ok, data } = await fetchJson("/api/sessions/claim-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          method,
          reference: method === "upi" ? paymentRef.trim() : "",
          payerName: (loserName.trim() || session.player_name || "").trim(),
          amount: payableAmount,
        }),
      });
      if (!ok) throw new Error(data.error || "Failed to notify counter");
      wasClaimedRef.current = true;
      await loadData();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to notify counter");
    } finally {
      setClaimingPay(false);
    }
  }

  const isRunning = table.status === "running";
  const isStopRequested = table.status === "stop_requested";
  const isFinalBillReady = Boolean(isStopRequested && session?.stopped_at);

  return (
    <main
      className={`snooker-baize-bg relative min-h-screen overflow-x-clip px-4 text-zinc-100 sm:px-6 ${
        table.status === "idle" ? "py-3 sm:py-6" : "py-5 sm:py-8"
      }`}
    >
      <div
        className={`relative mx-auto flex max-w-md flex-col animate-fade-up ${
          table.status === "idle" ? "gap-3" : "gap-5"
        }`}
      >
        {/* Luxury Club Crest Header */}
        <header
          className={`luxury-vault rounded-[1.5rem] ${
            table.status === "idle" ? "p-3 sm:p-4" : "p-4 sm:p-5"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#f3d59b]/50 bg-gradient-to-br from-rose-500 via-red-700 to-red-950 shadow-[0_8px_22px_rgba(0,0,0,0.65)]"
                aria-hidden="true"
              >
                <span className="h-4 w-4 rounded-full bg-[#fffaf0] text-[9px] font-black leading-4 text-red-950 text-center shadow-inner">
                  15
                </span>
                <span className="pointer-events-none absolute top-1.5 left-2 h-2 w-3.5 rounded-full bg-white/50 blur-[1px]" />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1 truncate text-[10px] font-semibold uppercase tracking-[0.24em] text-[#f3d59b]">
                  <Crown className="h-2.5 w-2.5 shrink-0 text-[#d4af37]" />
                  {table.clubs.name}
                </p>
                <h1 className="font-luxury truncate text-2xl font-semibold tracking-wide text-white">
                  {table.label}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="brass-pill flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-[#f8e6bd]">
                <IndianRupee className="h-3 w-3 text-[#f3d59b]" />
                <span>
                  {(session ? effectiveHourlyRate : rate).toFixed(0)}/hr
                </span>
              </div>
              {canSwitchTable ? (
                <button
                  type="button"
                  onClick={() => setSelectorOpen(true)}
                  className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/15 active:scale-95"
                >
                  <span>Tables</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span
                  title="Table switching is locked during an active session"
                  className="liquid-pill inline-flex items-center gap-1 rounded-full border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200"
                >
                  <Lock className="h-3 w-3" />
                  <span>Locked</span>
                </span>
              )}
            </div>
          </div>

          {/* Pricing Rule Badges */}
          {(Boolean(table.pricing?.minMinutes) ||
            Boolean(table.pricing?.extraPlayerRate) ||
            isPeakActive) && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5 text-[10px]">
              {Boolean(table.pricing?.minMinutes) && (
                <span className="liquid-pill rounded-full px-2.5 py-0.5 text-zinc-300">
                  Min {table.pricing?.minMinutes}m frame
                </span>
              )}
              {isPeakActive && (
                <span className="brass-pill rounded-full px-2.5 py-0.5 text-[#f8e6bd]">
                  Peak Rate Active
                </span>
              )}
              {Boolean(table.pricing?.extraPlayerRate) && (
                <span className="liquid-pill rounded-full px-2.5 py-0.5 text-zinc-300">
                  +₹{table.pricing?.extraPlayerRate}/hr per extra player (&gt;2)
                </span>
              )}
            </div>
          )}
        </header>

        {/* Payment Verified confirmation banner after Staff confirms receipt */}
        {verifiedBanner && table.status === "idle" && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-teal-400/45 bg-teal-500/15 px-4 py-2.5 text-xs font-semibold text-teal-100 animate-fade-up">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-300" />
              <span>Payment Verified by Counter — Thank you for playing!</span>
            </div>
            <button
              type="button"
              onClick={() => setVerifiedBanner(false)}
              aria-label="Dismiss payment verified banner"
              className="rounded-full p-1 text-teal-200/80 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Idle View: Compact Single-Screen Check-In Banner (Zero Scrolling Needed) */}
        {table.status === "idle" ? (
          <section className="luxury-vault flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="brass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#f3d59b]">
                <span className="relative flex h-2 w-2">
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#f3d59b]" />
                </span>
                Table Ready
              </span>
              <span className="font-pricing text-xs font-medium text-zinc-300 tabular-nums">
                00:00:00
              </span>
            </div>
            <p className="font-pricing text-sm font-semibold text-[#f8e6bd] tabular-nums">
              ₹{rate.toFixed(0)}
              <span className="text-[11px] font-normal text-zinc-400">/hr</span>
            </p>
          </section>
        ) : (
        /* Championship Baize Chrono Vault (Full Chronograph when Frame is Active / Checkout) */
        <section
          className={`luxury-vault relative overflow-hidden rounded-[2.25rem] p-6 text-center transition-all duration-500 ${
            isPaused
              ? "border-sky-300/45"
              : isStopRequested
              ? "border-amber-300/40"
              : isRunning
              ? "border-emerald-300/35"
              : ""
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 h-5 w-5 rounded-tl-xl border-t-2 border-l-2 border-[#f3d59b]/40"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 right-3 h-5 w-5 rounded-tr-xl border-t-2 border-r-2 border-[#f3d59b]/40"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 rounded-bl-xl border-b-2 border-l-2 border-[#f3d59b]/40"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 rounded-br-xl border-b-2 border-r-2 border-[#f3d59b]/40"
          />

          <div className="mx-auto mb-5 flex items-center justify-center">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] ${
                isPaused
                  ? "liquid-pill border-sky-400/45 bg-sky-500/15 text-sky-200"
                  : isFinalBillReady
                  ? "brass-pill text-[#f8e6bd]"
                  : isStopRequested
                  ? "liquid-pill border-amber-400/45 bg-amber-500/15 text-amber-200"
                  : isRunning
                  ? "liquid-pill border-emerald-400/45 bg-emerald-500/15 text-emerald-200"
                  : "brass-pill text-[#f3d59b]"
              }`}
            >
              <span className="relative flex h-2 w-2">
                {((isRunning && !isPaused) || isStopRequested) && (
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                      isStopRequested && !isFinalBillReady
                        ? "bg-amber-400"
                        : "bg-emerald-400"
                    }`}
                  />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    isPaused
                      ? "bg-sky-400"
                      : isStopRequested && !isFinalBillReady
                      ? "bg-amber-400"
                      : isRunning
                      ? "bg-emerald-400"
                      : "bg-[#f3d59b]"
                  }`}
                />
              </span>
              {isPaused
                ? "Timer Paused"
                : isFinalBillReady
                ? "Settlement Folio"
                : isStopRequested
                ? "Steward Notified"
                : "Frame In Play"}
            </span>
          </div>

          {isPaused && (
            <div className="mb-4 inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 text-xs text-sky-200">
              <PauseCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Paused: {session?.pause_reason || "Break"}</span>
            </div>
          )}

          {isPauseRequested && (
            <div className="mb-4 inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-xs text-amber-200">
              <Clock className="h-3.5 w-3.5 shrink-0 animate-pulse" />
              <span>
                Pause requested ({session?.pause_request_reason || "Short break"}) · Waiting for staff approval
              </span>
            </div>
          )}

          {/* Circular Chronograph Baize Progress Ring */}
          {(() => {
            const radius = 104;
            const circumference = 2 * Math.PI * radius;
            const ringPct = session ? Math.max(2, minuteProgressPct) : 100;
            const dashOffset =
              circumference - (ringPct / 100) * circumference;
            const strokeGradId = isPaused
              ? "ringGradPaused"
              : isStopRequested
              ? "ringGradStop"
              : session
              ? "ringGradLive"
              : "ringGradIdle";

            return (
              <div className="relative mx-auto flex h-[238px] w-[238px] items-center justify-center sm:h-[254px] sm:w-[254px]">
                {isRunning && !isPaused && (
                  <div className="pointer-events-none absolute inset-4 rounded-full bg-emerald-400/15 blur-2xl animate-baize-pulse" />
                )}

                <svg
                  viewBox="0 0 240 240"
                  className="absolute inset-0 h-full w-full -rotate-90"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="ringGradLive" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="55%" stopColor="#2dd4bf" />
                      <stop offset="100%" stopColor="#f3d59b" />
                    </linearGradient>
                    <linearGradient id="ringGradStop" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#f59e0b" />
                      <stop offset="100%" stopColor="#f8e6bd" />
                    </linearGradient>
                    <linearGradient id="ringGradPaused" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="100%" stopColor="#93c5fd" />
                    </linearGradient>
                    <linearGradient id="ringGradIdle" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="rgba(243,213,155,0.32)" />
                      <stop offset="100%" stopColor="rgba(16,185,129,0.22)" />
                    </linearGradient>
                  </defs>

                  {/* Outer dial base track */}
                  <circle
                    cx="120"
                    cy="120"
                    r={radius}
                    fill="rgba(0,0,0,0.28)"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="6"
                  />

                  {/* Subtle inner brass hairline */}
                  <circle
                    cx="120"
                    cy="120"
                    r={radius - 11}
                    fill="none"
                    stroke="rgba(243,213,155,0.14)"
                    strokeWidth="1"
                    strokeDasharray="2 6"
                  />

                  {/* Live animated progress arc */}
                  <circle
                    cx="120"
                    cy="120"
                    r={radius}
                    fill="none"
                    stroke={`url(#${strokeGradId})`}
                    strokeWidth={session ? "6.5" : "2.5"}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-[stroke-dashoffset] duration-700 ease-out"
                  />
                </svg>

                <div className="relative z-10 flex flex-col items-center justify-center px-3">
                  <p className="font-pricing relative text-[2.35rem] font-semibold leading-none tracking-tight text-[#fffdf7] tabular-nums drop-shadow-[0_4px_18px_rgba(0,0,0,0.55)] sm:text-[2.6rem]">
                    {hh}:{mm}:{ss}
                  </p>
                  <p className="mt-2.5 text-[11px] font-medium tracking-wide text-zinc-400">
                    {session?.stopped_at
                      ? `Closed ${formatClockTime(session.stopped_at)}`
                      : isPaused
                      ? "Paused time unbilled"
                      : session
                      ? `Minute ${billedMinutes} in play`
                      : "Ready to break"}
                  </p>
                </div>
              </div>
            );
          })()}

          <div className="mt-4 flex flex-col items-center">
            <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#f3d59b]/80">
              {isFinalBillReady
                ? "Total Settlement"
                : session
                ? "Current Frame Charge"
                : "Hourly Tariff"}
            </span>
            <p className="font-pricing mt-1.5 bg-gradient-to-b from-[#fffdf7] via-[#f8e6bd] to-[#d4af37] bg-clip-text text-[2.45rem] font-semibold leading-tight tracking-tight text-transparent tabular-nums">
              {session ? (
                <>₹{liveAmount.toFixed(2)}</>
              ) : (
                <>
                  ₹{rate.toFixed(2)}
                  <span className="ml-0.5 text-xl font-normal text-[#f3d59b]/80">
                    /hr
                  </span>
                </>
              )}
            </p>
            {session?.player_name && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                <span className="brass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-medium text-[#f8e6bd]">
                  <User className="h-3 w-3 text-[#d4af37]" />
                  {session.player_name}
                </span>
                <span className="liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-zinc-300">
                  <Users className="h-3 w-3 text-emerald-400" />
                  {activePlayerCount}P
                </span>
              </div>
            )}
          </div>

          {session && (
            <div className="mt-6 grid grid-cols-3 gap-2 text-left">
              <div className="liquid-glass-subtle rounded-2xl border-[#f3d59b]/15 px-3 py-2.5">
                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
                  Break
                </p>
                <p className="mt-0.5 text-xs font-semibold text-zinc-100 tabular-nums">
                  {formatClockTime(session.started_at)}
                </p>
              </div>
              <div className="liquid-glass-subtle rounded-2xl border-[#f3d59b]/15 px-3 py-2.5">
                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
                  Billed
                </p>
                <p className="mt-0.5 text-xs font-semibold text-zinc-100 tabular-nums">
                  {billedMinutes} min
                </p>
              </div>
              <div className="liquid-glass-subtle rounded-2xl border-[#f3d59b]/15 px-3 py-2.5">
                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
                  Tariff
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#f3d59b] tabular-nums">
                  ₹{effectiveHourlyRate.toFixed(0)}/hr
                </p>
              </div>
            </div>
          )}
        </section>
        )}

        {error && (
          <div className="liquid-glass-subtle rounded-2xl border-rose-400/35 bg-rose-500/15 px-4 py-3 text-center text-sm text-rose-200 animate-fade-up">
            {error}
          </div>
        )}

        {/* Above-the-Fold Check-In & Start CTA */}
        {table.status === "idle" && (
          <form onSubmit={startSession} className="space-y-3">
            <div className="luxury-vault space-y-2.5 rounded-[1.5rem] p-4">
              <div className="flex items-center justify-between border-b border-[#f3d59b]/15 pb-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f3d59b]">
                  Player Sign-In
                </p>
                <span className="text-[10px] tracking-wide text-zinc-400">
                  No scroll · 5s start
                </span>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-zinc-200">
                  Your Name <span className="text-[#f3d59b]">*</span>
                </span>
                <div className="liquid-glass-subtle flex items-center gap-2 rounded-xl border-white/10 px-3 py-2.5 transition focus-within:border-[#f3d59b]/60">
                  <User className="h-4 w-4 shrink-0 text-[#f3d59b]" />
                  <input
                    ref={nameInputRef}
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
                  />
                </div>
              </label>

              <label className="block space-y-1">
                <span className="flex items-center justify-between text-xs font-medium text-zinc-200">
                  <span>Mobile Number</span>
                  <span className="text-[10px] font-normal text-zinc-400">
                    Optional (offers &amp; receipt)
                  </span>
                </span>
                <div className="liquid-glass-subtle flex items-center gap-2 rounded-xl border-white/10 px-3 py-2.5 transition focus-within:border-[#f3d59b]/60">
                  <Phone className="h-4 w-4 shrink-0 text-zinc-400" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={playerPhone}
                    onChange={(e) =>
                      setPlayerPhone(sanitizePhoneInput(e.target.value))
                    }
                    placeholder="10-digit mobile (optional)"
                    className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
                  />
                </div>
              </label>

              <div className="space-y-1">
                <span className="flex items-center justify-between text-xs font-medium text-zinc-200">
                  <span>Players on Table</span>
                  <span className="text-[10px] text-zinc-400">
                    {playerCount} {playerCount === 1 ? "player" : "players"}
                  </span>
                </span>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setPlayerCount(cnt)}
                      className={`rounded-xl py-1.5 text-xs font-bold transition ${
                        playerCount === cnt
                          ? "brass-pill text-[#f8e6bd]"
                          : "liquid-glass-subtle text-zinc-400 hover:text-white"
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="glass-shimmer group relative flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[#f3d59b]/50 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 py-3.5 text-base font-bold tracking-wide text-[#fffdf7] shadow-[0_18px_40px_-10px_rgba(16,185,129,0.65)] transition-all duration-200 hover:brightness-110 active:scale-[0.985] disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#f8e6bd]" />
              ) : (
                <Play className="h-4 w-4 fill-[#f8e6bd] text-[#f8e6bd] transition-transform group-hover:translate-x-0.5" />
              )}
              {busy ? "Starting Frame…" : "Start Session"}
            </button>
          </form>
        )}

        {isRunning && session && (
          <div className="space-y-2.5">
            {!isPaused && !isPauseRequested && (
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setPauseReasonInput("Short break");
                  setPauseModalOpen(true);
                }}
                disabled={busy}
                className="liquid-glass flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/30 bg-sky-500/10 py-3.5 text-sm font-semibold tracking-wide text-sky-200 transition hover:bg-sky-500/20 active:scale-[0.985] disabled:opacity-50"
              >
                <PauseCircle className="h-4 w-4" />
                Request Pause (Needs Staff Approval)
              </button>
            )}

            {isPauseRequested && (
              <div className="liquid-glass-subtle flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-200">
                <Clock className="h-4 w-4 animate-pulse shrink-0" />
                Pause Requested — Timer continues until staff approves
              </div>
            )}

            {isPaused && (
              <div className="liquid-glass-subtle flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/35 bg-sky-500/10 px-4 py-3 text-xs font-semibold text-sky-200">
                <PauseCircle className="h-4 w-4 shrink-0" />
                Timer Paused by Staff — Ask counter to resume play
              </div>
            )}

            <button
              onClick={requestStop}
              disabled={busy}
              className="glass-shimmer flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[#f3d59b]/55 bg-gradient-to-r from-[#d4af37] via-[#e5c158] to-[#c99b2e] py-4 text-base font-bold tracking-wide text-zinc-950 shadow-[0_18px_40px_-10px_rgba(212,175,55,0.5)] transition-all duration-200 hover:brightness-105 active:scale-[0.985] disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Square className="h-4 w-4 fill-current" />
              )}
              {busy ? "Notifying Steward…" : "Request Stop"}
            </button>
          </div>
        )}

        {isStopRequested && session && (
          <section className="luxury-vault space-y-4 rounded-[2rem] border-[#f3d59b]/35 p-5 text-center animate-fade-up">
            <div className="flex items-center justify-center gap-2 text-[#f8e6bd]">
              {session.stopped_at ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <Clock className="h-5 w-5 animate-pulse text-[#f3d59b]" />
              )}
              <span className="text-sm font-semibold tracking-wide">
                {session.stopped_at
                  ? "Settlement Folio Ready"
                  : "Waiting for counter to lock timer…"}
              </span>
            </div>

            {!session.stopped_at && (
              <p className="text-xs text-zinc-400">
                The club steward has been notified. Your exact UPI checkout will appear here momentarily.
              </p>
            )}

            {session.stopped_at && (
              <>
                <div className="liquid-glass-subtle space-y-2 rounded-2xl border-[#f3d59b]/20 px-4 py-3 text-xs text-zinc-300">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#f3d59b]" />
                      {billedMinutes} min @ ₹{effectiveHourlyRate.toFixed(2)}/hr
                    </span>
                    <span className="font-bold text-white tabular-nums">
                      ₹{liveAmount.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-[#f3d59b]">
                    <span className="flex items-center gap-1 font-medium">
                      <Lock className="h-3 w-3" />
                      Fixed Exact Amount
                    </span>
                    <span className="font-mono text-zinc-300">
                      {table.clubs.upi_id}
                    </span>
                  </div>
                </div>

                {/* Loser Pays vs Fair Split Billing Selector */}
                <div className="liquid-glass-subtle space-y-2.5 rounded-2xl p-3.5 text-left">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#f3d59b]">
                      <Split className="h-3.5 w-3.5" />
                      {splitCount === 1 ? "Loser Pays / Full Bill" : "Fair Split Bill"}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      {splitCount === 1
                        ? "Single payer"
                        : `${splitCount} equal shares`}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          setSplitCount(n);
                          setActiveShareIdx(0);
                        }}
                        className={`rounded-xl py-1.5 text-xs font-bold transition ${
                          splitCount === n
                            ? "brass-pill text-[#f8e6bd]"
                            : "bg-white/5 text-zinc-400 hover:text-white"
                        }`}
                      >
                        {n === 1 ? "Loser" : `${n}x`}
                      </button>
                    ))}
                  </div>

                  {splitCount === 1 && (
                    <input
                      type="text"
                      maxLength={40}
                      value={loserName}
                      onChange={(e) => setLoserName(e.target.value)}
                      placeholder="Who lost / paying? (optional tag)"
                      className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-sky-400/50"
                    />
                  )}

                  {splitCount > 1 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {splitShares.map((amt, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setActiveShareIdx(i)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold tabular-nums transition ${
                            safeShareIdx === i
                              ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                              : "bg-white/5 text-zinc-400"
                          }`}
                        >
                          P{i + 1}: ₹{amt.toFixed(2)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <a
                  href={upiLink}
                  className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-[#f3d59b]/50 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 py-3.5 text-base font-bold text-[#fffdf7] shadow-lg shadow-emerald-950/60 transition-transform active:scale-[0.985]"
                >
                  <Smartphone className="h-4 w-4 text-[#f8e6bd]" />
                  Pay Exact ₹{payableAmount.toFixed(2)} via UPI
                </a>

                {/* Player <-> Staff Payment Verification Handshake */}
                {session.payment_verification?.claimed ? (
                  <div className="rounded-2xl border border-[#f0c48d]/45 bg-[#eab377]/15 px-4 py-3 text-left space-y-1 animate-fade-up">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#f7dec0]">
                      <Clock className="h-4 w-4 shrink-0 animate-pulse text-[#f0c48d]" />
                      <span>Payment Sent — Waiting for Counter Verification</span>
                    </div>
                    <p className="text-[11px] text-zinc-200">
                      Marked as paid via{" "}
                      <strong className="uppercase text-white">
                        {session.payment_verification.claimMethod || "UPI"}
                      </strong>
                      {session.payment_verification.claimRef
                        ? ` · Ref ${session.payment_verification.claimRef}`
                        : ""}
                      {session.payment_verification.claimedBy
                        ? ` · ${session.payment_verification.claimedBy}`
                        : ""}
                      . Stay here — this screen updates once staff confirms.
                    </p>
                  </div>
                ) : (
                  <div className="liquid-glass-subtle rounded-2xl border-[#f0c48d]/20 p-3.5 text-left space-y-2.5">
                    {session.payment_verification?.rejected && (
                      <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-[11px] text-rose-100">
                        <strong className="block font-semibold text-rose-200">
                          Payment not confirmed yet
                        </strong>
                        <span>
                          {session.payment_verification.rejectReason ||
                            "Please check your UPI app or show your screen at the counter."}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#f7dec0]">
                        Already Paid? Notify Counter
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        Removes confusion
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={24}
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="Last 4 digits of UPI Ref / UTR (optional)"
                      className="liquid-glass-subtle w-full rounded-xl px-3 py-2 font-mono text-xs text-white placeholder:font-sans placeholder:text-zinc-500 outline-none focus:border-[#f0c48d]/50"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={claimingPay}
                        onClick={() => void claimPayment("upi")}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 py-2 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30 active:scale-[0.98] disabled:opacity-50"
                      >
                        {claimingPay ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        I&apos;ve Paid UPI
                      </button>
                      <button
                        type="button"
                        disabled={claimingPay}
                        onClick={() => void claimPayment("cash")}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/25 active:scale-[0.98] disabled:opacity-50"
                      >
                        {claimingPay ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Paid Cash
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col items-center gap-2.5 pt-1">
                  <div className="rounded-2xl border-2 border-[#f3d59b]/45 bg-white p-3.5 shadow-[0_20px_40px_-10px_rgba(0,0,0,0.65)]">
                    <QRCodeSVG value={upiLink} size={156} />
                  </div>
                  <p className="text-xs text-zinc-400">
                    Locked to ₹{payableAmount.toFixed(2)}
                    {splitCount > 1
                      ? ` (Share ${safeShareIdx + 1}/${splitCount})`
                      : ""}{" "}
                    — scan with any UPI app
                  </p>
                </div>

                <a
                  href={waReceiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="liquid-pill inline-flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/15"
                >
                  <MessageCircle className="h-4 w-4" />
                  Get Digital Receipt on WhatsApp
                </a>
              </>
            )}
          </section>
        )}

        {/* Quick Club Leaderboard Footer (in-page modal so player stays on this main QR page) */}
        <footer className="flex items-center justify-center pt-1">
          <button
            type="button"
            onClick={() => setLeaderOpen(true)}
            className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-semibold text-[#f3d59b] transition hover:bg-white/10 active:scale-95"
          >
            <Trophy className="h-3.5 w-3.5 text-[#d4af37]" />
            Club Live Leaderboard
          </button>
        </footer>
      </div>

      {/* In-Page Live Leaderboard Sheet */}
      {leaderOpen && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => setLeaderOpen(false)}
        >
          <div
            className="animate-sheet-up luxury-vault w-full max-w-md space-y-4 rounded-[2rem] p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f3d59b]">
                  {table.clubs.name}
                </p>
                <h2 className="font-luxury flex items-center gap-2 text-xl font-semibold text-white">
                  <Trophy className="h-4 w-4 text-[#d4af37]" />
                  Club Live Leaderboard
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLeaderOpen(false)}
                className="liquid-pill rounded-full p-2 text-zinc-400 transition hover:text-white active:scale-90"
                aria-label="Close leaderboard"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[56vh] space-y-2 overflow-y-auto pr-0.5">
              {leaderLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-zinc-300">
                  <Loader2 className="h-4 w-4 animate-spin text-[#f3d59b]" />
                  Loading rankings…
                </div>
              ) : leaderRows.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-400">
                  No completed frames yet. Break a frame to claim #1!
                </p>
              ) : (
                leaderRows.slice(0, 15).map((row, idx) => (
                  <div
                    key={row.key}
                    className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs ${
                      idx === 0
                        ? "brass-pill border-[#d4af37]/50"
                        : "liquid-glass-subtle"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold text-[#f3d59b]">
                        #{idx + 1}
                      </span>
                      <span className="truncate font-semibold text-white">
                        {row.name}
                      </span>
                    </div>
                    <span className="text-zinc-300 tabular-nums">
                      {row.frames}F · {row.totalMinutes}m
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Player Pause Request Modal */}
      {pauseModalOpen && isRunning && session && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => setPauseModalOpen(false)}
        >
          <form
            onSubmit={requestPause}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up luxury-vault w-full max-w-sm space-y-4 rounded-[2rem] border border-sky-400/35 p-6"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-sky-300">
                  {table.label}
                </p>
                <h2 className="font-luxury text-xl font-semibold text-white">
                  Request Timer Pause
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPauseModalOpen(false)}
                className="liquid-pill rounded-full p-2 text-zinc-400 hover:text-white"
                aria-label="Close pause dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-zinc-300">
              Your timer stays running until the counter steward approves this pause request.
            </p>

            <div className="flex flex-wrap gap-1.5">
              {["Short break", "Restroom", "Cue / Chalk", "Refreshments"].map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPauseReasonInput(preset)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      pauseReasonInput === preset
                        ? "border border-sky-300/60 bg-sky-500/25 text-sky-100"
                        : "liquid-pill text-zinc-300 hover:text-white"
                    }`}
                  >
                    {preset}
                  </button>
                )
              )}
            </div>

            <input
              type="text"
              required
              maxLength={80}
              value={pauseReasonInput}
              onChange={(e) => setPauseReasonInput(e.target.value)}
              placeholder="Reason for pause"
              className="liquid-glass-subtle w-full rounded-xl border border-white/10 px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400/60"
            />

            <button
              type="submit"
              disabled={busy}
              className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-xl border border-sky-300/40 bg-gradient-to-r from-sky-400 to-cyan-300 py-3 text-sm font-bold text-slate-950 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PauseCircle className="h-4 w-4" />
              )}
              Send Pause Request to Staff
            </button>
          </form>
        </div>
      )}

      {/* Animated Liquid Glass Table Selector Sheet */}
      {selectorOpen && canSwitchTable && (
        <div
          className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => setSelectorOpen(false)}
        >
          <div
            className="animate-sheet-up luxury-vault w-full max-w-md space-y-4 rounded-[2rem] p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f3d59b]">
                  {table.clubs.name}
                </p>
                <h2 className="font-luxury text-xl font-semibold text-white">
                  Select a Snooker Table
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectorOpen(false)}
                className="liquid-pill rounded-full p-2 text-zinc-400 transition hover:text-white active:scale-90"
                aria-label="Close table selector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="liquid-glass-subtle flex items-center gap-2 rounded-xl border-[#f3d59b]/15 px-3 py-2 text-[11px] text-zinc-300">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#f3d59b]" />
              <span>
                Tables currently in session are locked so ongoing frames cannot be disturbed.
              </span>
            </div>

            <div className="max-h-[58vh] overflow-y-auto pr-0.5">
              <TableSelectorList
                tables={allTables}
                loading={selectorLoading}
                error={selectorError}
                currentTableId={tableId}
                onSelectTable={(selected) => {
                  setSelectorOpen(false);
                  router.replace(`/t/${selected.id}`);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function PlayerTablePage() {
  return (
    <_Suspense
      fallback={
        <main className="snooker-baize-bg flex min-h-screen items-center justify-center text-sm text-[#f3d59b]">
          Preparing Table Lounge…
        </main>
      }
    >
      <PlayerTablePageInner />
    </_Suspense>
  );
}
