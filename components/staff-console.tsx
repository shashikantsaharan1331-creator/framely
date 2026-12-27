"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  Lock,
  Unlock,
  Play,
  Square,
  Banknote,
  QrCode,
  Radio,
  AlertCircle,
  Loader2,
  Clock,
  Printer,
  X,
  Copy,
  Check,
  ExternalLink,
  Ban,
  ShieldCheck,
  Pause,
  PlayCircle,
  MessageCircle,
  Tv,
  ClipboardCheck,
  ArrowUpRight,
  Volume2,
  VolumeX,
  UserPlus,
  Users,
  Trash2,
  RotateCw,
} from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";
import { copyTextToClipboard } from "@/lib/clipboard";
import { calculateHourlyBill, type PricingRules } from "@/lib/billing";
import {
  buildWhatsAppBillReceipt,
  toWhatsAppDigits,
} from "@/lib/player-info";
import type { CurrentShiftSummary } from "@/lib/shift";
import type { WaitlistEntry } from "@/lib/waitlist";
import type { PaymentVerificationState } from "@/lib/payment-state";
import { playStaffAlertChime, unlockStaffAudio } from "@/lib/sound-alert";
import { PinKeypad } from "@/components/pin-keypad";
import { GlassToast, type GlassToastState } from "@/components/glass-toast";
import { ConsoleSkeleton } from "@/components/console-skeleton";

type TableRow = {
  id: string;
  club_id?: string;
  label: string;
  rate_per_min: number;
  status: string;
  pricing?: PricingRules | null;
  clubs?: { name?: string; upi_id?: string } | null;
  session?: {
    id: string;
    status: string;
    started_at?: string;
    stopped_at?: string | null;
    ended_at?: string | null;
    amount_due?: number | null;
    amount?: number | null;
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
  } | null;
};

type FilterMode = "all" | "playing" | "attention" | "ready";

function formatElapsed(elapsedSec: number) {
  const safe = Math.max(0, Math.floor(elapsedSec));
  const h = String(Math.floor(safe / 3600)).padStart(2, "0");
  const m = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
  const s = String(safe % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function formatClockTime(iso?: string) {
  if (!iso) return "--:--";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function StaffConsoleView({ clubKey }: { clubKey?: string }) {
  const storageKey = `framely_staff_pin_${clubKey || "default"}`;
  const clubStorageKey = "framely_staff_club_default";
  const [clubInput, setClubInput] = useState("");
  const [activeClubKey, setActiveClubKey] = useState(clubKey || "");
  const activeClubKeyRef = useRef(clubKey || "");
  const [pinInput, setPinInput] = useState("");
  const pinInputRef = useRef<HTMLInputElement>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(true);
  const skipInitialSyncRef = useRef(false);
  const [staffLocked, setStaffLocked] = useState(false);
  const [authError, setAuthError] = useState("");
  const [actionError, setActionError] = useState("");
  const [clubInfo, setClubInfo] = useState<{
    id: string;
    name: string;
    slug: string;
  } | null>(null);
  const [subscription, setSubscription] = useState<{
    planStatus: string;
    isActiveOrTrial: boolean;
  } | null>(null);
  const [tables, setTables] = useState<TableRow[]>([]);
  const [nowMs, setNowMs] = useState<number>(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [filter, setFilter] = useState<FilterMode>("all");

  // Quick QR Preview modal state
  const [qrTable, setQrTable] = useState<TableRow | null>(null);
  const [origin, setOrigin] = useState("");
  const [copiedQr, setCopiedQr] = useState(false);

  // Cancel session modal state
  const [cancelTarget, setCancelTarget] = useState<{
    tableId: string;
    tableLabel: string;
    sessionId: string;
  } | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  // Pause session modal state
  const [pauseTarget, setPauseTarget] = useState<{
    tableId: string;
    tableLabel: string;
    sessionId: string;
  } | null>(null);
  const [pauseReason, setPauseReason] = useState("");
  const [pausing, setPausing] = useState(false);
  const [pauseError, setPauseError] = useState("");

  // Shift Handover & Cash-in-Drawer modal state
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [shiftInfo, setShiftInfo] = useState<CurrentShiftSummary | null>(null);
  const [shiftLoading, setShiftLoading] = useState(false);
  const [shiftStaffName, setShiftStaffName] = useState("");
  const [shiftCountedCash, setShiftCountedCash] = useState("");
  const [shiftNotes, setShiftNotes] = useState("");
  const [shiftSaving, setShiftSaving] = useState(false);
  const [shiftError, setShiftError] = useState("");
  const [shiftSuccess, setShiftSuccess] = useState("");

  // Sound alerts on counter staff tablet
  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef(true);
  const seenAlertKeysRef = useRef<Set<string>>(new Set());
  const alertsInitializedRef = useRef(false);

  // Peak-Hour Waitlist / Queue ("Next Up")
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [waitName, setWaitName] = useState("");
  const [waitPhone, setWaitPhone] = useState("");
  const [waitCount, setWaitCount] = useState("2");
  const [waitNotes, setWaitNotes] = useState("");
  const [waitSaving, setWaitSaving] = useState(false);
  const [waitBusyId, setWaitBusyId] = useState<string | null>(null);
  const [waitError, setWaitError] = useState("");
  const [toast, setToast] = useState<GlassToastState>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [rematchByTable, setRematchByTable] = useState<
    Record<
      string,
      { playerName?: string | null; playerPhone?: string | null; playerCount?: number }
    >
  >({});

  function showToast(
    message: string,
    tone: "success" | "error" | "info" = "success"
  ) {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }

  const loadOverview = useCallback(
    async (activePin: string, overrideClub?: string): Promise<boolean> => {
      try {
        const effectiveClub = (overrideClub ?? activeClubKeyRef.current).trim();
        const q = effectiveClub
          ? `?clubKey=${encodeURIComponent(effectiveClub)}`
          : "";
        const { ok, status, data } = await fetchJson<{
          club?: { id: string; name: string; slug: string };
          subscription?: { planStatus: string; isActiveOrTrial: boolean };
          tables?: TableRow[];
          waitlist?: WaitlistEntry[];
          lanOrigin?: string | null;
          serverNow?: string;
          staffLocked?: boolean;
        }>(`/api/staff/overview${q}`, {
          headers: { "x-staff-pin": activePin },
          cache: "no-store",
        });

        if (status === 401 || status === 423 || status === 429) {
          if (status === 401) {
            sessionStorage.removeItem(storageKey);
            setPin(null);
            setPinInput("");
            setStaffLocked(false);
          } else if (status === 423 || data.staffLocked) {
            sessionStorage.removeItem(storageKey);
            setPin(null);
            setPinInput("");
            setStaffLocked(true);
          }
          setAuthError(
            data.error ||
              (status === 423
                ? "Staff Vault locked after 10 wrong attempts. Enter the 4-digit Owner PIN to unlock."
                : status === 429
                ? "Too many wrong PIN attempts. Please wait."
                : "Wrong PIN. Please try again.")
          );
          setTimeout(() => pinInputRef.current?.focus(), 0);
          return false;
        }

        if (!ok) {
          const msg = data.error || "Failed to load overview";
          setActionError(msg);
          setAuthError(msg);
          return false;
        }

        if (data.club) {
          setClubInfo(data.club);
          // Ensure Owner Vault stays locked in this tab and QR print route shares Staff PIN
          sessionStorage.removeItem(`framely_owner_pin_${data.club.slug}`);
          sessionStorage.removeItem(`framely_owner_token_${data.club.slug}`);
          sessionStorage.setItem(`framely_staff_pin_${data.club.slug}`, activePin);
        }
        if (data.subscription) setSubscription(data.subscription);
        setStaffLocked(false);
        const nextTables = data.tables ?? [];
        setTables(nextTables);
        if (Array.isArray(data.waitlist)) {
          setWaitlist(data.waitlist);
        }

        // Sound Alert detection: chime once per newly arriving Stop Request, Pause Request, or Payment Claim
        const currentKeys = new Set<string>();
        let newAlertKind: "stop_requested" | "pause_requested" | null = null;
        for (const tbl of nextTables) {
          const s = tbl.session;
          if (!s) continue;
          if (s.payment_verification?.claimed && s.payment_verification.claimedAt) {
            const key = `${s.id}:payment_claimed:${s.payment_verification.claimedAt}`;
            currentKeys.add(key);
            if (
              alertsInitializedRef.current &&
              !seenAlertKeysRef.current.has(key)
            ) {
              newAlertKind = "stop_requested";
            }
          }
          if (s.stopped_at || s.ended_at) continue;
          if (s.status === "stop_requested") {
            const key = `${s.id}:stop_requested`;
            currentKeys.add(key);
            if (
              alertsInitializedRef.current &&
              !seenAlertKeysRef.current.has(key)
            ) {
              newAlertKind = "stop_requested";
            }
          }
          if (s.pause_requested && !s.is_paused) {
            const key = `${s.id}:pause_requested`;
            currentKeys.add(key);
            if (
              alertsInitializedRef.current &&
              !seenAlertKeysRef.current.has(key) &&
              newAlertKind !== "stop_requested"
            ) {
              newAlertKind = "pause_requested";
            }
          }
        }
        seenAlertKeysRef.current = currentKeys;
        if (!alertsInitializedRef.current) {
          alertsInitializedRef.current = true;
          if (currentKeys.size > 0 && soundEnabledRef.current) {
            const hasStop = Array.from(currentKeys).some((k) =>
              k.endsWith(":stop_requested")
            );
            void playStaffAlertChime(hasStop ? "stop_requested" : "pause_requested");
          }
        } else if (newAlertKind && soundEnabledRef.current) {
          void playStaffAlertChime(newAlertKind);
        }
        setNowMs(
          data.serverNow ? new Date(data.serverNow).getTime() : Date.now()
        );
        if (
          data.lanOrigin &&
          (window.location.hostname === "localhost" ||
            window.location.hostname === "127.0.0.1")
        ) {
          setOrigin(data.lanOrigin);
        }
        setAuthError("");
        setActionError("");
        return true;
      } catch (e: unknown) {
        const msg =
          e instanceof Error ? e.message : "Failed to load overview";
        setActionError(msg);
        setAuthError(msg);
        return false;
      }
    },
    [storageKey]
  );

  useEffect(() => {
    let cancelled = false;
    const restore = setTimeout(() => {
      // Automatically lock Owner Vault in this tab whenever Staff Vault is opened
      sessionStorage.removeItem("framely_owner_pin_default");
      sessionStorage.removeItem("framely_owner_token_default");
      if (clubKey) {
        sessionStorage.removeItem(`framely_owner_pin_${clubKey}`);
        sessionStorage.removeItem(`framely_owner_token_${clubKey}`);
      }
      setNowMs(Date.now());
      setOrigin(window.location.origin);
      const saved = sessionStorage.getItem(storageKey);
      const savedClub = clubKey || sessionStorage.getItem(clubStorageKey) || "";
      if (!saved || !savedClub) {
        setRestoring(false);
        return;
      }
      activeClubKeyRef.current = savedClub;
      if (!clubKey) {
        setClubInput(savedClub);
        setActiveClubKey(savedClub);
      }
      void loadOverview(saved, savedClub).then((verified) => {
        if (cancelled) return;
        if (verified) {
          skipInitialSyncRef.current = true;
          setPin(saved);
        }
        setRestoring(false);
      });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(restore);
    };
  }, [clubKey, storageKey, loadOverview]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (!pin) return;
    const syncSoundPref = setTimeout(() => {
      const savedPref = localStorage.getItem("framely_staff_sound_enabled");
      if (savedPref === "false") {
        setSoundEnabled(false);
      }
    }, 0);
    const handleFirstTap = () => {
      void unlockStaffAudio();
    };
    window.addEventListener("pointerdown", handleFirstTap, { once: true });
    return () => {
      clearTimeout(syncSoundPref);
      window.removeEventListener("pointerdown", handleFirstTap);
    };
  }, [pin]);

  async function toggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEnabledRef.current = next;
    localStorage.setItem("framely_staff_sound_enabled", String(next));
    if (next) {
      await unlockStaffAudio();
      void playStaffAlertChime("test");
      showToast("Tablet sound alerts enabled");
    } else {
      showToast("Tablet sound alerts muted", "info");
    }
  }

  async function handleWaitlistAction(
    payload: Record<string, unknown>,
    busyKey?: string
  ) {
    if (!pin) return;
    if (busyKey) setWaitBusyId(busyKey);
    else setWaitSaving(true);
    setWaitError("");
    try {
      const effectiveClub = activeClubKeyRef.current || clubInfo?.slug || "";
      const { ok, data } = await fetchJson<{
        entries?: WaitlistEntry[];
        error?: string;
      }>("/api/staff/waitlist", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-pin": pin,
        },
        body: JSON.stringify({
          ...payload,
          ...(clubInfo?.id ? { clubId: clubInfo.id } : {}),
          ...(effectiveClub ? { clubKey: effectiveClub } : {}),
        }),
      });
      if (!ok) {
        setWaitError(data.error || "Waitlist update failed");
        return;
      }
      if (Array.isArray(data.entries)) {
        setWaitlist(data.entries);
      }
      if (payload.action === "add") {
        setWaitName("");
        setWaitPhone("");
        setWaitCount("2");
        setWaitNotes("");
        showToast("Added to Next Up Waitlist");
      } else if (payload.action === "seat") {
        showToast("Marked seated ✓");
      } else if (payload.action === "remove") {
        showToast("Removed from waitlist", "info");
      }
    } catch (e: unknown) {
      setWaitError(
        e instanceof Error ? e.message : "Waitlist update failed"
      );
    } finally {
      setWaitSaving(false);
      setWaitBusyId(null);
    }
  }

  function handleLockStaffConsole() {
    sessionStorage.removeItem(storageKey);
    if (clubInfo?.slug) {
      sessionStorage.removeItem(`framely_staff_pin_${clubInfo.slug}`);
    }
    if (!clubKey) {
      sessionStorage.removeItem(clubStorageKey);
      setClubInput("");
      setActiveClubKey("");
      activeClubKeyRef.current = "";
    }
    alertsInitializedRef.current = false;
    seenAlertKeysRef.current = new Set();
    setClubInfo(null);
    setTables([]);
    setWaitlist([]);
    setPin(null);
    setPinInput("");
    setStaffLocked(false);
  }

  useEffect(() => {
    if (!pin) return;
    let initial: ReturnType<typeof setTimeout> | null = null;
    if (skipInitialSyncRef.current) {
      skipInitialSyncRef.current = false;
    } else {
      initial = setTimeout(() => {
        void loadOverview(pin);
      }, 0);
    }
    const poll = setInterval(() => {
      void loadOverview(pin);
    }, 5000);
    const tick = setInterval(() => setNowMs((prev) => prev + 1000), 1000);
    return () => {
      if (initial) clearTimeout(initial);
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [pin, loadOverview]);

  async function submitStaffPin(rawPin: string) {
    const targetClub = (clubKey || clubInput).trim();
    const cleaned = rawPin.trim();
    if (!targetClub) {
      setAuthError("Please enter your club name first.");
      return;
    }
    if (cleaned.length !== 4 || unlocking) return;
    setUnlocking(true);
    setAuthError("");
    const verified = await loadOverview(cleaned, targetClub);
    if (verified) {
      activeClubKeyRef.current = targetClub;
      setActiveClubKey(targetClub);
      if (!clubKey) {
        sessionStorage.setItem(clubStorageKey, targetClub);
      }
      sessionStorage.setItem(storageKey, cleaned);
      skipInitialSyncRef.current = true;
      setPin(cleaned);
    }
    setUnlocking(false);
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    await submitStaffPin(pinInput);
  }

  async function runAction(
    tableId: string,
    endpoint: string,
    payload: Record<string, unknown>
  ) {
    if (!pin) return;
    setBusyId(tableId);
    setActionError("");
    try {
      const { ok, status, data } = await fetchJson(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-pin": pin,
        },
        body: JSON.stringify({
          ...payload,
          ...(clubInfo?.id ? { clubId: clubInfo.id } : {}),
        }),
      });
      if (status === 401) {
        sessionStorage.removeItem(storageKey);
        setPin(null);
        setPinInput("");
        setAuthError("Session expired or wrong PIN. Please re-enter PIN.");
        return;
      }
      if (!ok) {
        setActionError(data.error || "Action failed");
        return;
      }
      await loadOverview(pin);
    } catch (e: unknown) {
      setActionError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCopyQrUrl(url: string) {
    const copied = await copyTextToClipboard(url);
    if (copied) {
      setCopiedQr(true);
      showToast("Table QR link copied!");
      setTimeout(() => setCopiedQr(false), 1800);
    } else {
      showToast("Copy blocked on this browser context", "error");
    }
  }

  async function handleConfirmCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!pin || !cancelTarget) return;
    const trimmed = cancelReason.trim();
    if (trimmed.length < 5) {
      setCancelError("Please enter a reason (at least 5 characters).");
      return;
    }

    setCancelling(true);
    setCancelError("");
    try {
      const { ok, data } = await fetchJson("/api/sessions/cancel", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-pin": pin,
        },
        body: JSON.stringify({
          sessionId: cancelTarget.sessionId,
          reason: trimmed,
          ...(clubInfo?.id ? { clubId: clubInfo.id } : {}),
        }),
      });
      if (!ok) {
        setCancelError(data.error || "Failed to cancel session");
        return;
      }
      setCancelTarget(null);
      setCancelReason("");
      await loadOverview(pin);
      showToast("Session cancelled & logged", "info");
    } catch (e: unknown) {
      setCancelError(
        e instanceof Error ? e.message : "Failed to cancel session"
      );
    } finally {
      setCancelling(false);
    }
  }

  async function handleConfirmPause(e: React.FormEvent) {
    e.preventDefault();
    if (!pin || !pauseTarget) return;
    const trimmed = pauseReason.trim();
    if (trimmed.length < 3) {
      setPauseError("Enter a pause reason (at least 3 characters).");
      return;
    }

    setPausing(true);
    setPauseError("");
    try {
      const { ok, data } = await fetchJson("/api/sessions/pause", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-pin": pin,
        },
        body: JSON.stringify({
          sessionId: pauseTarget.sessionId,
          action: "pause",
          reason: trimmed,
          ...(clubInfo?.id ? { clubId: clubInfo.id } : {}),
        }),
      });
      if (!ok) {
        setPauseError(data.error || "Failed to pause session");
        return;
      }
      setPauseTarget(null);
      setPauseReason("");
      await loadOverview(pin);
      showToast("Session paused");
    } catch (e: unknown) {
      setPauseError(e instanceof Error ? e.message : "Failed to pause session");
    } finally {
      setPausing(false);
    }
  }

  async function openShiftModal() {
    if (!pin) return;
    setShiftModalOpen(true);
    setShiftLoading(true);
    setShiftError("");
    setShiftSuccess("");
    setShiftNotes("");
    try {
      const effectiveClub = activeClubKey || clubInfo?.slug || "";
      const q = effectiveClub ? `?clubKey=${encodeURIComponent(effectiveClub)}` : "";
      const { ok, data } = await fetchJson<{
        currentShift?: CurrentShiftSummary;
      }>(`/api/staff/shift${q}`, {
        headers: { "x-staff-pin": pin },
        cache: "no-store",
      });
      if (!ok || !data.currentShift) {
        setShiftError(data.error || "Failed to load current shift summary");
        return;
      }
      setShiftInfo(data.currentShift);
      setShiftCountedCash("");
    } catch (e: unknown) {
      setShiftError(
        e instanceof Error ? e.message : "Failed to load shift summary"
      );
    } finally {
      setShiftLoading(false);
    }
  }

  async function handleConfirmShift(e: React.FormEvent) {
    e.preventDefault();
    if (!pin) return;
    setShiftSaving(true);
    setShiftError("");
    setShiftSuccess("");
    const hasCountedCash = shiftCountedCash.trim() !== "";
    try {
      const { ok, data } = await fetchJson<{
        currentShift?: CurrentShiftSummary;
      }>("/api/staff/shift", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-staff-pin": pin,
        },
        body: JSON.stringify({
          clubId: clubInfo?.id,
          clubKey: activeClubKey || clubInfo?.slug,
          staffName: shiftStaffName.trim(),
          countedCash: hasCountedCash ? Number(shiftCountedCash) : null,
          notes: shiftNotes.trim(),
        }),
      });
      if (!ok) {
        setShiftError(data.error || "Failed to submit shift handover");
        return;
      }
      if (data.currentShift) setShiftInfo(data.currentShift);
      setShiftCountedCash("");
      setShiftNotes("");
      setShiftSuccess(
        hasCountedCash
          ? "Shift closed & drawer reconciled. Next shift started at ₹0."
          : "Shift closed & handover logged. Next shift started at ₹0."
      );
    } catch (e: unknown) {
      setShiftError(
        e instanceof Error ? e.message : "Failed to submit shift handover"
      );
    } finally {
      setShiftSaving(false);
    }
  }

  if (restoring && !pin) {
    return <ConsoleSkeleton variant="staff" />;
  }

  if (!pin) {
    return (
      <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden p-5 text-white">
        <form
          onSubmit={handleUnlock}
          className="liquid-glass relative w-full max-w-sm space-y-5 rounded-[2rem] p-6 sm:p-7 animate-fade-up"
        >
          <div className="flex items-center gap-3">
            <span className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-gradient-to-br from-emerald-400 via-emerald-600 to-emerald-950 shadow-lg">
              <span className="h-4 w-4 rounded-full bg-white/90 text-[10px] font-black leading-4 text-emerald-950 text-center">
                8
              </span>
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                Staff Console
              </p>
              <h1 className="text-2xl font-bold tracking-tight">
                Enter Club PIN
              </h1>
            </div>
          </div>

          {!clubKey && (
            <label className="block space-y-1 text-xs">
              <span className="text-zinc-300">Club Name or Code</span>
              <input
                type="text"
                required
                value={clubInput}
                onChange={(e) => {
                  setClubInput(e.target.value);
                  setStaffLocked(false);
                  setAuthError("");
                }}
                placeholder="Enter exact club name (e.g. The Snookey Cafe)"
                className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
              />
            </label>
          )}

          {(clubKey || clubInput.trim().length > 0) && (
            <div className="space-y-3 animate-fade-up">
              {staffLocked && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-100">
                  Staff Vault locked after 10 wrong attempts. Enter the{" "}
                  <strong className="text-white">4-digit Owner PIN</strong>{" "}
                  below to unlock and reset attempts.
                </div>
              )}

              <PinKeypad
                accent={staffLocked ? "amber" : "emerald"}
                value={pinInput}
                onChange={setPinInput}
                onComplete={(completed) => void submitStaffPin(completed)}
                disabled={unlocking}
                label={staffLocked ? "4-Digit Owner PIN" : "4-Digit Staff PIN"}
                inputRef={pinInputRef}
              />
            </div>
          )}

          {authError && (
            <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-center text-xs text-red-200">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={unlocking || !(clubKey || clubInput.trim()) || pinInput.length < 4}
            className={`glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border py-3.5 font-bold shadow-lg transition active:scale-[0.98] disabled:opacity-50 ${
              staffLocked
                ? "border-amber-300/50 bg-gradient-to-r from-amber-400 to-orange-400 text-zinc-950"
                : "border-emerald-300/40 bg-gradient-to-r from-emerald-500 to-teal-400 text-emerald-950 shadow-emerald-950/50"
            }`}
          >
            {unlocking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Unlock className="h-4 w-4" />
            )}
            {staffLocked ? "Unlock with Owner PIN" : "Unlock Dashboard"}
          </button>

          <div className="space-y-2 border-t border-white/10 pt-4 text-center text-[11px] text-zinc-400">
            <p>
              Wrong club or need portal login?{" "}
              <Link
                href="/login"
                className="font-semibold text-emerald-300 whitespace-nowrap hover:underline"
              >
                Club Portal (/login) →
              </Link>
            </p>
            <div className="pt-1">
              <Link
                href={clubKey ? `/c/${clubKey}/owner` : "/owner"}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                Go to Owner Vault
                <ArrowUpRight className="h-3.5 w-3.5 text-amber-300/80" />
              </Link>
            </div>
          </div>
        </form>
      </main>
    );
  }

  const enriched = tables.map((t) => {
    const session = t.session;
    const stoppedAt = session?.stopped_at ?? session?.ended_at ?? null;
    const isActive = Boolean(session && !stoppedAt);
    const isAwaitingPay = Boolean(session && stoppedAt);
    const isStopRequested = session?.status === "stop_requested" && !stoppedAt;
    const isPaused = Boolean(session?.is_paused && !stoppedAt);
    const isPauseRequested = Boolean(
      session?.pause_requested && !isPaused && !stoppedAt
    );
    const endMs = stoppedAt ? new Date(stoppedAt).getTime() : nowMs;
    const rawElapsedSec =
      session?.started_at && endMs > 0
        ? Math.max(
            0,
            Math.floor((endMs - new Date(session.started_at).getTime()) / 1000)
          )
        : 0;
    const elapsedSec = Math.max(
      0,
      rawElapsedSec - (session?.total_paused_sec ?? 0)
    );
    const { billedMinutes, amountDue: calculatedAmt } = session
      ? calculateHourlyBill(elapsedSec, Number(t.rate_per_min), {
          rules: t.pricing,
          playerCount: session.player_count ?? 2,
          startedAt: session.started_at,
        })
      : { billedMinutes: 0, amountDue: 0 };
    const estimatedAmt =
      session?.amount_due ?? session?.amount ?? calculatedAmt;

    return {
      table: t,
      session,
      stoppedAt,
      isActive,
      isAwaitingPay,
      isStopRequested,
      isPaused,
      isPauseRequested,
      elapsedSec,
      billedMinutes,
      estimatedAmt: Number(estimatedAmt || 0),
    };
  });

  const activeCount = enriched.filter((item) => item.isActive).length;
  const attentionCount = enriched.filter(
    (item) =>
      item.isStopRequested || item.isAwaitingPay || item.isPauseRequested
  ).length;
  const openBillTotal = enriched.reduce(
    (sum, item) => (item.session ? sum + item.estimatedAmt : sum),
    0
  );

  const filteredTables = enriched
    .filter((item) => {
      if (filter === "playing") return item.isActive;
      if (filter === "attention")
        return (
          item.isStopRequested || item.isAwaitingPay || item.isPauseRequested
        );
      if (filter === "ready") return !item.session;
      return true;
    })
    .sort((a, b) => {
      const rank = (x: typeof a) =>
        x.isStopRequested
          ? 0
          : x.isPauseRequested
          ? 1
          : x.isAwaitingPay
          ? 2
          : x.isActive
          ? 3
          : 4;
      const diff = rank(a) - rank(b);
      return diff !== 0 ? diff : a.table.label.localeCompare(b.table.label);
    });

  const normalizedOrigin = origin.trim().replace(/\/+$/, "");
  const qrUrl = qrTable ? `${normalizedOrigin}/t/${qrTable.id}` : "";
  const navSlug = clubKey || clubInfo?.slug || "";
  const qrHref = navSlug ? `/c/${navSlug}/qr` : "/staff/qr";
  const ownerHref = navSlug ? `/c/${navSlug}/owner` : "/owner";
  const tvHref = navSlug ? `/c/${navSlug}/tv` : "/tv";

  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-x-clip px-4 pt-6 pb-24 text-white sm:px-8 sm:py-8">
      <GlassToast toast={toast} onDismiss={() => setToast(null)} />
      <div className="relative mx-auto max-w-6xl space-y-5 sm:space-y-6 animate-fade-up">
        {/* Dedicated top utility strip — keeps Owner Vault easy to spot yet well clear of Staff buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Counter Staff Mode
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleSound()}
              title={
                soundEnabled
                  ? "Tablet sound alerts active (tap to mute)"
                  : "Sound alerts muted (tap to enable & test chime)"
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md transition active:scale-95 ${
                soundEnabled
                  ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                  : "border-white/15 bg-white/5 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>{soundEnabled ? "Sound On" : "Muted"}</span>
            </button>

            <Link
              href={ownerHref}
              className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 shadow-lg shadow-black/25 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-300/60 hover:bg-amber-500/25 active:scale-95"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
              Owner Vault
              <ArrowUpRight className="h-3.5 w-3.5 text-amber-300/80" />
            </Link>
          </div>
        </div>

        <header className="liquid-glass flex flex-col gap-4 rounded-3xl p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-gradient-to-br from-emerald-400 via-emerald-600 to-emerald-950 shadow-md">
              <span className="h-3.5 w-3.5 rounded-full bg-white/90 text-[9px] font-black leading-[14px] text-emerald-950 text-center">
                6
              </span>
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                  {clubInfo?.name || "Club Command"}
                </p>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <Radio className="h-2.5 w-2.5 animate-pulse" />
                  Live
                </span>
              </div>
              <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">
                Tables & Billing
              </h1>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => void openShiftModal()}
              className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-2xl sm:rounded-xl border-emerald-400/30 bg-emerald-500/15 px-3 py-2.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-95"
            >
              <ClipboardCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              <span>Shift Handover</span>
            </button>

            <Link
              href={tvHref}
              className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-2xl sm:rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 active:scale-95"
            >
              <Tv className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              <span>TV Mode</span>
            </Link>

            <Link
              href={qrHref}
              className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-2xl sm:rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 active:scale-95"
            >
              <Printer className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              <span>Print QRs</span>
            </Link>

            <button
              onClick={handleLockStaffConsole}
              className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-2xl sm:rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 active:scale-95"
            >
              <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span>Lock</span>
            </button>
          </div>
        </header>

        {subscription && !subscription.isActiveOrTrial && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-100">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
            <span>
              Club subscription is <strong className="uppercase">{subscription.planStatus}</strong>. Starting new tables is blocked; existing active tables can still be stopped and settled.
            </span>
          </div>
        )}

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="liquid-glass-subtle rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Total Tables
            </p>
            <p className="font-pricing mt-1 text-2xl font-semibold tabular-nums">{tables.length}</p>
          </div>
          <div className="liquid-glass-subtle rounded-2xl border-emerald-400/20 p-4">
            <p className="text-[11px] uppercase tracking-wider text-emerald-300/80">
              Playing Now
            </p>
            <p className="font-pricing mt-1 text-2xl font-semibold text-emerald-300 tabular-nums">
              {activeCount}
            </p>
          </div>
          <div
            className={`liquid-glass-subtle rounded-2xl p-4 ${
              attentionCount > 0 ? "border-amber-400/35 bg-amber-500/10" : ""
            }`}
          >
            <p className="text-[11px] uppercase tracking-wider text-amber-300/90">
              Needs Action
            </p>
            <p className="font-pricing mt-1 text-2xl font-semibold text-amber-300 tabular-nums">
              {attentionCount}
            </p>
          </div>
          <div className="liquid-glass-subtle rounded-2xl p-4">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Running Total
            </p>
            <p className="font-pricing mt-1 text-2xl font-semibold text-white tabular-nums">
              ₹{openBillTotal.toFixed(0)}
            </p>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="liquid-pill grid w-full grid-cols-4 rounded-2xl p-1 sm:inline-flex sm:w-auto">
            {(
              [
                { id: "all", label: `All (${tables.length})` },
                { id: "playing", label: `Playing (${activeCount})` },
                { id: "attention", label: `Action (${attentionCount})` },
                {
                  id: "ready",
                  label: `Ready (${tables.length - enriched.filter((e) => e.session).length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`rounded-xl px-1.5 py-2 text-center text-[11px] font-semibold whitespace-nowrap transition sm:px-3 sm:py-1.5 sm:text-xs ${
                  filter === tab.id
                    ? "bg-emerald-500/25 text-emerald-200 shadow-inner"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setWaitlistOpen((prev) => !prev)}
            className={`liquid-pill inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-semibold transition active:scale-95 ${
              waitlistOpen || waitlist.length > 0
                ? "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                : "text-zinc-200 hover:bg-white/10"
            }`}
          >
            <Users className="h-3.5 w-3.5 text-amber-300" />
            <span>Next Up Waitlist ({waitlist.length})</span>
          </button>
        </div>

        {actionError && (
          <div className="liquid-glass-subtle flex items-center gap-2 rounded-2xl border-red-400/35 bg-red-500/15 px-4 py-3 text-sm text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {filteredTables.map(
            ({
              table: t,
              session,
              stoppedAt,
              isActive,
              isAwaitingPay,
              isStopRequested,
              isPaused,
              isPauseRequested,
              elapsedSec,
              billedMinutes,
              estimatedAmt,
            }) => {
              const isBusy = busyId === t.id;
              const minutePct =
                session && !stoppedAt ? ((elapsedSec % 60) / 60) * 100 : 100;

              const waUrl =
                session && (session.player_phone || isAwaitingPay)
                  ? `https://wa.me/${toWhatsAppDigits(
                      session.player_phone
                    )}?text=${encodeURIComponent(
                      buildWhatsAppBillReceipt({
                        clubName:
                          t.clubs?.name || clubInfo?.name || "Snooker Club",
                        tableLabel: t.label,
                        playerName: session.player_name,
                        durationText: `${formatElapsed(
                          elapsedSec
                        )} (${billedMinutes} min)`,
                        totalAmount: estimatedAmt,
                        statusLabel: isAwaitingPay
                          ? "Final Bill Due"
                          : "Frame Active",
                      })
                    )}`
                  : null;

              return (
                <article
                  key={t.id}
                  className={`liquid-glass group relative flex flex-col justify-between space-y-4 rounded-[1.75rem] p-5 transition-all duration-300 hover:-translate-y-0.5 ${
                    isPaused
                      ? "border-sky-400/45"
                      : session?.payment_verification?.claimed
                      ? "border-[#f0c48d]/60 shadow-[0_0_28px_-12px_rgba(234,179,119,0.5)]"
                      : isStopRequested || isPauseRequested
                      ? "border-amber-400/45 shadow-amber-950/30"
                      : isAwaitingPay
                      ? "border-rose-400/40 shadow-rose-950/25"
                      : isActive
                      ? "border-emerald-400/35 shadow-emerald-950/30"
                      : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            isPaused
                              ? "bg-sky-400"
                              : isStopRequested || isPauseRequested
                              ? "bg-amber-400 animate-ping"
                              : isAwaitingPay
                              ? "bg-rose-400"
                              : isActive
                              ? "bg-emerald-400"
                              : "bg-zinc-500"
                          }`}
                        />
                        <h2 className="text-lg font-bold tracking-tight">
                          {t.label}
                        </h2>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        ₹{Number(t.rate_per_min).toFixed(2)} / hr
                        {session?.started_at && (
                          <span> · Started {formatClockTime(session.started_at)}</span>
                        )}
                      </p>
                      {session?.player_name && (
                        <p className="mt-0.5 text-[11px] font-medium text-emerald-300/90">
                          Player: {session.player_name}
                          {session.player_count && session.player_count !== 2
                            ? ` (${session.player_count}P)`
                            : ""}
                          {session.player_phone ? ` · ${session.player_phone}` : ""}
                        </p>
                      )}
                      {isPaused && session?.pause_reason && (
                        <p className="mt-0.5 text-[11px] text-sky-300">
                          Paused: {session.pause_reason}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCopiedQr(false);
                          setQrTable(t);
                        }}
                        title="Show Table QR"
                        className="liquid-pill rounded-lg p-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-emerald-300"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                      </button>
                      <span
                        className={`liquid-pill rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                          isPaused
                            ? "border-sky-400/40 bg-sky-500/20 text-sky-200"
                            : isStopRequested || isPauseRequested
                            ? "border-amber-400/40 bg-amber-500/20 text-amber-200"
                            : isAwaitingPay
                            ? "border-rose-400/40 bg-rose-500/20 text-rose-200"
                            : isActive
                            ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                            : "text-zinc-400"
                        }`}
                      >
                        {isPaused
                          ? "Paused"
                          : session?.payment_verification?.claimed
                          ? "Verify Paid"
                          : isStopRequested
                          ? "Stop Requested"
                          : isPauseRequested
                          ? "Pause Requested"
                          : isAwaitingPay
                          ? "Unpaid"
                          : isActive
                          ? "Playing"
                          : "Ready"}
                      </span>
                    </div>
                  </div>

                  <div className="liquid-glass-subtle rounded-2xl p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-zinc-500" />
                        <span className="font-timer text-2xl font-normal tracking-[0.03em] tabular-nums">
                          {session ? formatElapsed(elapsedSec) : "00:00:00"}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xl font-bold text-emerald-300 tabular-nums">
                          ₹{session ? estimatedAmt.toFixed(2) : "0.00"}
                        </span>
                        {session && (
                          <p className="text-[10px] text-zinc-400">
                            {billedMinutes} min billed
                          </p>
                        )}
                      </div>
                    </div>

                    {session && (
                      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            isPaused
                              ? "bg-sky-400"
                              : isStopRequested
                              ? "bg-amber-400"
                              : isAwaitingPay
                              ? "bg-rose-400"
                              : "bg-emerald-400"
                          }`}
                          style={{ width: `${Math.max(4, minutePct)}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {session && isPauseRequested && !isPaused && !isAwaitingPay && (
                      <div className="mb-1 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs text-amber-100">
                        <span>
                          Player asked to pause:{" "}
                          <strong className="text-white">
                            {session.pause_request_reason || "Short break"}
                          </strong>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runAction(t.id, "/api/sessions/pause", {
                                sessionId: session.id,
                                action: "pause",
                                reason:
                                  session.pause_request_reason ||
                                  "Player requested pause",
                              })
                            }
                            className="rounded-lg bg-sky-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:brightness-105 disabled:opacity-50"
                          >
                            Approve Pause
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              runAction(t.id, "/api/sessions/pause", {
                                sessionId: session.id,
                                action: "reject",
                              })
                            }
                            className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-semibold text-zinc-200 transition hover:bg-white/20 disabled:opacity-50"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    )}

                    {!session && (
                      <div className="flex flex-1 items-center gap-2">
                        <button
                          disabled={isBusy}
                          onClick={() =>
                            runAction(t.id, "/api/sessions/start", {
                              tableId: t.id,
                            })
                          }
                          className="glass-shimmer flex flex-1 items-center justify-center gap-2 rounded-xl border border-sky-300/40 bg-gradient-to-r from-sky-500 to-blue-500 py-2.5 text-sm font-bold text-slate-950 transition active:scale-[0.98] disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Play className="h-4 w-4 fill-current" />
                          )}
                          {isBusy ? "Starting…" : "Start Table"}
                        </button>
                        {rematchByTable[t.id] && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              const prev = rematchByTable[t.id];
                              void runAction(t.id, "/api/sessions/start", {
                                tableId: t.id,
                                playerName: prev.playerName || undefined,
                                playerPhone: prev.playerPhone || undefined,
                                playerCount: prev.playerCount || 2,
                              });
                            }}
                            title="Restart next frame with same players"
                            className="liquid-pill inline-flex items-center gap-1.5 rounded-xl border-amber-300/35 bg-amber-400/15 px-3 py-2.5 text-xs font-bold text-amber-100 transition hover:bg-amber-400/25 active:scale-[0.98] disabled:opacity-50"
                          >
                            <RotateCw className="h-3.5 w-3.5 text-amber-300" />
                            <span>
                              Rematch
                              {rematchByTable[t.id].playerName
                                ? ` · ${rematchByTable[t.id].playerName!.split(" ")[0]}`
                                : ""}
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    {session && !isAwaitingPay && (
                      <>
                        {session.status === "running" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              if (isPaused) {
                                void runAction(t.id, "/api/sessions/pause", {
                                  sessionId: session.id,
                                  action: "resume",
                                });
                              } else {
                                setPauseError("");
                                setPauseReason("");
                                setPauseTarget({
                                  tableId: t.id,
                                  tableLabel: t.label,
                                  sessionId: session.id,
                                });
                              }
                            }}
                            className={`liquid-pill inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition disabled:opacity-50 ${
                              isPaused
                                ? "border-sky-400/45 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30"
                                : "text-zinc-200 hover:bg-white/10"
                            }`}
                          >
                            {isPaused ? (
                              <>
                                <PlayCircle className="h-4 w-4" />
                                Resume
                              </>
                            ) : (
                              <>
                                <Pause className="h-3.5 w-3.5" />
                                Pause
                              </>
                            )}
                          </button>
                        )}
                        <button
                          disabled={isBusy}
                          onClick={() =>
                            runAction(t.id, "/api/sessions/stop", {
                              sessionId: session.id,
                              tableId: t.id,
                            })
                          }
                          className={`flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition active:scale-[0.98] disabled:opacity-50 ${
                            isStopRequested
                              ? "glass-shimmer border-amber-300/50 bg-gradient-to-r from-amber-400 to-orange-400 text-zinc-950"
                              : "border-rose-400/35 bg-rose-500/85 text-white hover:bg-rose-500"
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Square className="h-3.5 w-3.5 fill-current" />
                          )}
                          {isBusy
                            ? "Stopping…"
                            : isStopRequested
                            ? "Confirm Stop"
                            : "Stop Timer"}
                        </button>
                      </>
                    )}

                    {session && isAwaitingPay && (
                      <>
                        {session.payment_verification?.claimed && (
                          <div className="mb-1 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f0c48d]/45 bg-[#eab377]/15 px-3 py-2 text-xs text-[#f7dec0]">
                            <div className="min-w-0">
                              <strong className="block text-white">
                                Player says PAID ·{" "}
                                <span className="uppercase">
                                  {session.payment_verification.claimMethod || "UPI"}
                                </span>
                                {session.payment_verification.claimRef
                                  ? ` (Ref ${session.payment_verification.claimRef})`
                                  : ""}
                              </strong>
                              <span className="text-[11px] text-[#f0c48d]/90">
                                Check your app / drawer before confirming
                                {session.payment_verification.claimedBy
                                  ? ` · ${session.payment_verification.claimedBy}`
                                  : ""}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                runAction(t.id, "/api/sessions/reject-payment", {
                                  sessionId: session.id,
                                  reason:
                                    "Not received yet — please show your payment confirmation screen at the counter.",
                                })
                              }
                              className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 transition hover:bg-rose-500/30 disabled:opacity-50"
                            >
                              Not Received
                            </button>
                          </div>
                        )}
                        <button
                          disabled={isBusy}
                          onClick={() => {
                            if (session.player_name || session.player_count) {
                              setRematchByTable((prev) => ({
                                ...prev,
                                [t.id]: {
                                  playerName: session.player_name,
                                  playerPhone: session.player_phone,
                                  playerCount: session.player_count ?? 2,
                                },
                              }));
                            }
                            void runAction(t.id, "/api/sessions/pay", {
                              sessionId: session.id,
                              method: "cash",
                            });
                          }}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-300/35 bg-gradient-to-r from-emerald-500 to-teal-400 py-2.5 text-sm font-bold text-emerald-950 transition active:scale-[0.98] disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Banknote className="h-4 w-4" />
                          )}
                          Paid Cash
                        </button>
                        <button
                          disabled={isBusy}
                          onClick={() => {
                            if (session.player_name || session.player_count) {
                              setRematchByTable((prev) => ({
                                ...prev,
                                [t.id]: {
                                  playerName: session.player_name,
                                  playerPhone: session.player_phone,
                                  playerCount: session.player_count ?? 2,
                                },
                              }));
                            }
                            void runAction(t.id, "/api/sessions/pay", {
                              sessionId: session.id,
                              method: "upi",
                            });
                          }}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-300/35 bg-gradient-to-r from-sky-400 to-blue-500 py-2.5 text-sm font-bold text-slate-950 transition active:scale-[0.98] disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <QrCode className="h-4 w-4" />
                          )}
                          Paid UPI
                        </button>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Send WhatsApp Receipt"
                            className="liquid-pill inline-flex items-center justify-center rounded-xl px-3 py-2.5 text-emerald-300 transition hover:bg-emerald-500/15"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        )}
                      </>
                    )}

                    {session && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setCancelError("");
                          setCancelReason("");
                          setCancelTarget({
                            tableId: t.id,
                            tableLabel: t.label,
                            sessionId: session.id,
                          });
                        }}
                        title="Cancel Session (Requires Reason)"
                        className="liquid-pill inline-flex items-center justify-center rounded-xl px-3 py-2.5 text-zinc-300 transition hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
                      >
                        <Ban className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </article>
              );
            }
          )}
        </div>

        {filteredTables.length === 0 && (
          <div className="liquid-glass-subtle rounded-3xl p-8 text-center text-sm text-zinc-400">
            No tables match the current filter.
          </div>
        )}

        {/* Peak-Hour Waitlist / Queue ("Next Up") */}
        {(waitlistOpen || waitlist.length > 0) && (
          <section className="liquid-glass rounded-3xl border-amber-400/25 p-5 sm:p-6 space-y-4 animate-fade-up">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300">
                  Peak-Hour Queue
                </p>
                <h2 className="text-lg font-bold tracking-tight">
                  Next Up Waitlist ({waitlist.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWaitlistOpen((prev) => !prev)}
                className="liquid-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/15"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {waitlistOpen ? "Hide Add Form" : "Add Player"}
              </button>
            </div>

            {waitlistOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleWaitlistAction({
                    action: "add",
                    playerName: waitName,
                    playerPhone: waitPhone,
                    playerCount: Number(waitCount || 2),
                    notes: waitNotes,
                  });
                }}
                className="liquid-glass-subtle grid gap-2.5 rounded-2xl p-3.5 sm:grid-cols-12"
              >
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={waitName}
                  onChange={(e) => setWaitName(e.target.value)}
                  placeholder="Player name (e.g. Rahul)"
                  className="liquid-glass-subtle rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400/60 sm:col-span-4"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  value={waitPhone}
                  onChange={(e) => setWaitPhone(e.target.value)}
                  placeholder="WhatsApp / Mobile (optional)"
                  className="liquid-glass-subtle rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400/60 sm:col-span-3"
                />
                <select
                  value={waitCount}
                  onChange={(e) => setWaitCount(e.target.value)}
                  className="liquid-glass-subtle rounded-xl bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-amber-400/60 sm:col-span-2"
                >
                  <option value="2">2 Players</option>
                  <option value="3">3 Players</option>
                  <option value="4">4 Players</option>
                  <option value="1">Solo</option>
                </select>
                <input
                  type="text"
                  maxLength={120}
                  value={waitNotes}
                  onChange={(e) => setWaitNotes(e.target.value)}
                  placeholder="Pref (e.g. Snooker)"
                  className="liquid-glass-subtle rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-amber-400/60 sm:col-span-2"
                />
                <button
                  type="submit"
                  disabled={waitSaving}
                  className="glass-shimmer flex items-center justify-center gap-1 rounded-xl border border-amber-300/45 bg-gradient-to-r from-amber-400 to-orange-400 py-2 text-xs font-bold text-zinc-950 disabled:opacity-50 sm:col-span-1"
                >
                  {waitSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Add"
                  )}
                </button>
              </form>
            )}

            {waitError && (
              <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {waitError}
              </p>
            )}

            {waitlist.length === 0 ? (
              <p className="py-3 text-center text-xs text-zinc-400">
                No waiting groups right now. Use Add Player when all tables are busy.
              </p>
            ) : (
              <div className="space-y-2.5">
                {waitlist.map((entry, idx) => {
                  const waitMins = Math.max(
                    0,
                    Math.floor(
                      (nowMs - new Date(entry.createdAt).getTime()) / 60000
                    )
                  );
                  const clubLabel =
                    clubInfo?.name || "our snooker club";
                  const notifyMsg = `Hi ${entry.playerName}! A table is now ready for you (${entry.playerCount} players) at ${clubLabel}. Head to the counter to start your frame!`;
                  const waHref = entry.playerPhone
                    ? `https://wa.me/${toWhatsAppDigits(
                        entry.playerPhone
                      )}?text=${encodeURIComponent(notifyMsg)}`
                    : null;
                  const entryBusy = waitBusyId === entry.id;

                  return (
                    <div
                      key={entry.id}
                      className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 font-mono text-[10px] font-bold text-amber-200">
                            #{idx + 1}
                          </span>
                          <span className="font-semibold text-white">
                            {entry.playerName}
                          </span>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-zinc-300">
                            {entry.playerCount}P
                          </span>
                          {entry.status === "notified" && (
                            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                              Notified ✓
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          Waiting {waitMins}m
                          {entry.playerPhone ? ` · ${entry.playerPhone}` : ""}
                          {entry.notes ? ` · ${entry.notes}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {waHref ? (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              void handleWaitlistAction(
                                { action: "notify", entryId: entry.id },
                                entry.id
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/30"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Notify on WhatsApp
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={entryBusy}
                            onClick={() =>
                              void handleWaitlistAction(
                                { action: "notify", entryId: entry.id },
                                entry.id
                              )
                            }
                            className="liquid-pill inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/15 disabled:opacity-50"
                          >
                            Mark Called
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={entryBusy}
                          onClick={() =>
                            void handleWaitlistAction(
                              { action: "seat", entryId: entry.id },
                              entry.id
                            )
                          }
                          className="liquid-pill inline-flex items-center gap-1 rounded-xl border-emerald-400/30 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/15 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Seat
                        </button>
                        <button
                          type="button"
                          disabled={entryBusy}
                          onClick={() =>
                            void handleWaitlistAction(
                              { action: "remove", entryId: entry.id },
                              entry.id
                            )
                          }
                          title="Remove from Waitlist"
                          className="liquid-pill rounded-xl p-1.5 text-zinc-400 hover:text-rose-300 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Single Table QR Quick Preview Modal */}
      {qrTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="liquid-glass w-full max-w-sm space-y-4 rounded-[2rem] p-6 text-center animate-fade-up">
            <div className="flex items-center justify-between">
              <div className="text-left">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                  {qrTable.clubs?.name || "Table QR"}
                </p>
                <h2 className="text-lg font-bold">{qrTable.label}</h2>
              </div>
              <button
                type="button"
                onClick={() => setQrTable(null)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mx-auto inline-block rounded-2xl border border-white/25 bg-white p-4 shadow-xl">
              <QRCodeSVG value={qrUrl} size={180} level="M" />
            </div>

            <div className="space-y-1.5 text-left">
              <label className="block text-[10px] uppercase tracking-wider text-zinc-400">
                Phone-Reachable URL
              </label>
              <input
                type="url"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="http://192.168.1.33:3000"
                className="liquid-glass-subtle w-full rounded-xl px-3 py-2 font-mono text-[11px] text-zinc-200 outline-none focus:border-emerald-400/60"
              />
              <p className="truncate rounded-xl bg-black/30 px-3 py-1.5 font-mono text-[10px] text-zinc-400">
                {qrUrl}
              </p>
              {(origin.includes("localhost") || origin.includes("127.0.0.1")) && (
                <p className="text-[11px] text-amber-300">
                  Phones cannot reach localhost — enter your LAN IP (e.g. http://192.168.1.33:3000).
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopyQrUrl(qrUrl)}
                className="liquid-pill flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold text-zinc-100 hover:bg-white/10"
              >
                {copiedQr ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy URL
                  </>
                )}
              </button>
              <Link
                href={`/t/${qrTable.id}`}
                target="_blank"
                className="liquid-pill flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/15"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open
              </Link>
              <Link
                href={qrHref}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300/35 bg-emerald-500/20 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Pause Session Reason Modal */}
      {pauseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmPause}
            className="liquid-glass w-full max-w-sm space-y-4 rounded-[2rem] border-sky-400/30 p-6 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-sky-300">
                  Audit Logged Pause
                </p>
                <h2 className="text-lg font-bold">
                  Pause {pauseTarget.tableLabel}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPauseTarget(null)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                "Table brushing",
                "Tea / smoke break",
                "Cue / ball change",
                "Power issue",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPauseReason(preset)}
                  className={`liquid-pill rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    pauseReason === preset
                      ? "border-sky-400/50 bg-sky-500/20 text-sky-200"
                      : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Pause Reason</span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={200}
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
                placeholder="Reason for pausing timer…"
                className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400/60"
              />
            </label>

            {pauseError && (
              <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {pauseError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPauseTarget(null)}
                className="liquid-pill flex-1 rounded-xl py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pausing}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sky-300/40 bg-sky-500 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
              >
                {pausing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Pause className="h-3.5 w-3.5" />
                )}
                Confirm Pause
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Session Mandatory Reason Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmCancel}
            className="liquid-glass w-full max-w-sm space-y-4 rounded-[2rem] border-rose-400/30 p-6 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-rose-300">
                  Audit Logged Action
                </p>
                <h2 className="text-lg font-bold">
                  Cancel {cancelTarget.tableLabel}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Cancellations require a reason and are permanently recorded with elapsed time in the Owner Audit Log.
            </p>

            <div className="flex flex-wrap gap-1.5">
              {[
                "Accidental start",
                "Player left early",
                "Wrong table selected",
                "Power / table issue",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCancelReason(preset)}
                  className={`liquid-pill rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    cancelReason === preset
                      ? "border-rose-400/50 bg-rose-500/20 text-rose-200"
                      : "text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Mandatory Reason</span>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={240}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Explain why this session is being cancelled…"
                className="liquid-glass-subtle w-full resize-none rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-rose-400/60"
              />
            </label>

            {cancelError && (
              <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {cancelError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="liquid-pill flex-1 rounded-xl py-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/10"
              >
                Keep Session
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-300/40 bg-rose-500 py-2.5 text-xs font-bold text-white transition hover:bg-rose-400 disabled:opacity-50"
              >
                {cancelling ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Ban className="h-3.5 w-3.5" />
                )}
                Confirm Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Shift Handover & Cash-in-Drawer Reconciliation Modal */}
      {shiftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmShift}
            className="liquid-glass max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-[2rem] border-emerald-400/30 p-6 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                  Cash-in-Drawer Reconciliation
                </p>
                <h2 className="text-lg font-bold">Shift Handover</h2>
              </div>
              <button
                type="button"
                onClick={() => setShiftModalOpen(false)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {shiftLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-zinc-300">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                Calculating shift cash drawer…
              </div>
            ) : (
              <>
                {shiftInfo && (
                  <div className="liquid-glass-subtle grid grid-cols-3 gap-2 rounded-2xl p-3.5 text-center">
                    <div>
                      <p className="text-[10px] uppercase text-zinc-400">
                        Expected Cash
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-emerald-300 tabular-nums">
                        ₹{shiftInfo.expectedCash.toFixed(2)}
                      </p>
                      <p className="text-[10px] text-zinc-500">
                        {shiftInfo.cashCount} frames
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-zinc-400">
                        UPI Settled
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-sky-300 tabular-nums">
                        ₹{shiftInfo.upiTotal.toFixed(2)}
                      </p>
                      <p className="text-[10px] text-zinc-500">
                        {shiftInfo.upiCount} frames
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-zinc-400">
                        Cancelled
                      </p>
                      <p className="mt-0.5 font-mono text-base font-bold text-rose-300 tabular-nums">
                        {shiftInfo.cancelledCount}
                      </p>
                      <p className="text-[10px] text-zinc-500">frames</p>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <label className="block space-y-1 text-xs">
                    <span className="text-zinc-300">Your Name (Outgoing Staff)</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={shiftStaffName}
                      onChange={(e) => setShiftStaffName(e.target.value)}
                      placeholder="e.g. Amit"
                      className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="text-zinc-300">
                      Actual Cash Counted in Drawer (₹){" "}
                      <span className="text-zinc-500">(optional)</span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={shiftCountedCash}
                      onChange={(e) => setShiftCountedCash(e.target.value)}
                      placeholder="Leave blank to skip drawer count"
                      className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 font-mono text-base font-bold text-white outline-none focus:border-emerald-400/60"
                    />
                  </label>

                  {shiftInfo && shiftCountedCash !== "" && (
                    (() => {
                      const diff = Number(
                        (
                          Number(shiftCountedCash) - shiftInfo.expectedCash
                        ).toFixed(2)
                      );
                      const isMatch = Math.abs(diff) < 1;
                      return (
                        <div
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                            isMatch
                              ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                              : diff < 0
                              ? "border-rose-400/35 bg-rose-500/15 text-rose-200"
                              : "border-amber-400/35 bg-amber-500/15 text-amber-200"
                          }`}
                        >
                          {isMatch
                            ? "Exact Cash Match ✓"
                            : diff < 0
                            ? `Cash Shortage: -₹${Math.abs(diff).toFixed(2)} (note required)`
                            : `Cash Excess: +₹${diff.toFixed(2)} (note required)`}
                        </div>
                      );
                    })()
                  )}

                  <label className="block space-y-1 text-xs">
                    <span className="text-zinc-300">
                      Handover Notes{" "}
                      <span className="text-zinc-500">
                        (required if entered cash has variance)
                      </span>
                    </span>
                    <textarea
                      rows={2}
                      value={shiftNotes}
                      onChange={(e) => setShiftNotes(e.target.value)}
                      placeholder="Drawer note, pending change, or explanation…"
                      className="liquid-glass-subtle w-full resize-none rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-emerald-400/60"
                    />
                  </label>
                </div>
              </>
            )}

            {shiftError && (
              <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {shiftError}
              </p>
            )}
            {shiftSuccess && (
              <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                {shiftSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={shiftLoading || shiftSaving}
              className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/40 bg-gradient-to-r from-emerald-500 to-teal-400 py-3 text-sm font-bold text-emerald-950 disabled:opacity-50"
            >
              {shiftSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ClipboardCheck className="h-4 w-4" />
              )}
              Close Shift & Log Handover
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
