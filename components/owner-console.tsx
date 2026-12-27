"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ShieldCheck,
  Lock,
  Unlock,
  Banknote,
  QrCode,
  AlertTriangle,
  IndianRupee,
  RefreshCw,
  Loader2,
  ArrowLeft,
  ArrowRight,
  Calendar,
  History,
  ReceiptText,
  Plus,
  Pencil,
  Trash2,
  X,
  Clock,
  Upload,
  Users,
  Download,
  Phone,
  Sliders,
  Crown,
  Send,
  Check,
  Trophy,
  ClipboardCheck,
  UserCircle,
  MessageSquare,
  LifeBuoy,
  Bug,
  Mail,
  MessageCircle,
  Copy,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";
import { copyTextToClipboard } from "@/lib/clipboard";
import { calculateHourlyBill, type PricingRules } from "@/lib/billing";
import { buildLockedUpiLink, isValidUpiId, parseUpiUri } from "@/lib/upi";
import { toWhatsAppDigits } from "@/lib/player-info";
import type { ClubSubscription } from "@/lib/club-config";
import type {
  CurrentShiftSummary,
  ShiftHandoverRecord,
} from "@/lib/shift";
import { PinKeypad } from "@/components/pin-keypad";
import { GlassToast, type GlassToastState } from "@/components/glass-toast";
import { ConsoleSkeleton } from "@/components/console-skeleton";
import { OwnerRevenueChart } from "@/components/owner-revenue-chart";

type RangeMode = "today" | "7d" | "30d" | "all";

type SummaryStats = {
  cashTotal: number;
  cashCount: number;
  upiTotal: number;
  upiCount: number;
  totalRevenue: number;
  paidCount: number;
  cancelledCount: number;
  openCount: number;
  auditCount: number;
};

type ActiveTableSession = {
  id: string;
  started_at: string;
  stopped_at: string | null;
  status: string;
  amount_due: number | null;
  player_name: string | null;
  player_phone: string | null;
  player_count?: number;
  is_paused?: boolean;
  total_paused_sec?: number;
  pause_reason?: string | null;
};

type TableBreakdown = {
  tableId: string;
  label: string;
  rate_per_min: number;
  status: string;
  pricing?: PricingRules;
  cashTotal: number;
  upiTotal: number;
  totalRevenue: number;
  paidCount: number;
  cancelledCount: number;
  activeSession: ActiveTableSession | null;
};

type SessionRow = {
  id: string;
  table_id: string;
  table_label: string;
  started_at: string;
  stopped_at: string | null;
  amount_due: number | null;
  payment_method: string | null;
  status: string;
  created_at: string;
  player_name?: string | null;
  player_phone?: string | null;
  player_count?: number;
  is_paused?: boolean;
  total_paused_sec?: number;
};

type AuditRow = {
  id: string;
  session_id: string | null;
  table_label: string | null;
  action: string;
  reason: string | null;
  created_at: string;
};

type ClubInfo = {
  id: string;
  name: string;
  upi_id: string;
  slug?: string;
};

type ContactRow = {
  key: string;
  name: string;
  phone: string | null;
  visits: number;
  totalSpent: number;
  lastVisitAt: string;
};

type SupportTicketItem = {
  id: string;
  type: "feedback" | "issue";
  subject: string;
  message: string;
  status: string;
  createdAt: string;
};

type OwnerResponse = {
  clubName: string;
  club: ClubInfo | null;
  ownerProfile?: {
    ownerName: string | null;
    email: string | null;
    phone: string | null;
    hasPassword: boolean;
    createdAt: string;
  };
  supportContact?: {
    whatsapp: string | null;
    email: string | null;
  };
  supportTickets?: SupportTicketItem[];
  pricing?: PricingRules;
  subscription?: ClubSubscription;
  shifts?: {
    currentShift: CurrentShiftSummary;
    handovers: ShiftHandoverRecord[];
  };
  summary: SummaryStats;
  tableBreakdown: TableBreakdown[];
  sessions: SessionRow[];
  contacts: ContactRow[];
  auditLogs: AuditRow[];
  serverNow: string;
};

function formatDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(
  startedAt: string,
  stoppedAt: string | null,
  nowMs?: number,
  pausedSec = 0
) {
  if (!stoppedAt && !nowMs) return "00:00";
  const endMs = stoppedAt ? new Date(stoppedAt).getTime() : (nowMs as number);
  const sec = Math.max(
    0,
    Math.floor((endMs - new Date(startedAt).getTime()) / 1000) - pausedSec
  );
  const h = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(mins).padStart(
      2,
      "0"
    )}:${String(rem).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function formatElapsedHMS(
  startedAt: string,
  nowMs: number,
  stoppedAt?: string | null,
  pausedSec = 0
) {
  if (!stoppedAt && !nowMs) return "00:00:00";
  const endMs = stoppedAt ? new Date(stoppedAt).getTime() : nowMs;
  const sec = Math.max(
    0,
    Math.floor((endMs - new Date(startedAt).getTime()) / 1000) - pausedSec
  );
  const h = String(Math.floor(sec / 3600)).padStart(2, "0");
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function getLocalTodayString() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shiftDateString(isoDate: string, deltaDays: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ? new Date(`${isoDate}T00:00:00`)
    : new Date();
  base.setDate(base.getDate() + deltaDays);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const day = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function OwnerConsoleView({ clubKey }: { clubKey?: string }) {
  const router = useRouter();
  const storageKey = `framely_owner_pin_${clubKey || "default"}`;
  const tokenStorageKey = `framely_owner_token_${clubKey || "default"}`;
  const [pinInput, setPinInput] = useState("");
  const pinInputRef = useRef<HTMLInputElement>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(true);
  const skipInitialSyncRef = useRef(false);
  const summaryReqSeqRef = useRef(0);
  const [authError, setAuthError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [range, setRange] = useState<RangeMode>("today");
  const [selectedDate, setSelectedDate] = useState("");
  const [activeTab, setActiveTab] = useState<
    "audit" | "sessions" | "contacts" | "shifts"
  >("audit");
  const [sessionFilter, setSessionFilter] = useState<
    "all" | "paid" | "cancelled"
  >("all");

  const [data, setData] = useState<OwnerResponse | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);
  const [offsetMs, setOffsetMs] = useState(0);

  // Table CRUD modal
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<TableBreakdown | null>(null);
  const [formLabel, setFormLabel] = useState("");
  const [formRate, setFormRate] = useState("140");
  const [savingTable, setSavingTable] = useState(false);
  const [modalError, setModalError] = useState("");

  // UPI & QR settings modal
  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [upiClubName, setUpiClubName] = useState("");
  const [upiIdInput, setUpiIdInput] = useState("");
  const [upiPasteInput, setUpiPasteInput] = useState("");
  const [upiSaving, setUpiSaving] = useState(false);
  const [upiError, setUpiError] = useState("");
  const [upiNotice, setUpiNotice] = useState("");

  // Club Rename modal
  const [clubNameModalOpen, setClubNameModalOpen] = useState(false);
  const [clubNameInput, setClubNameInput] = useState("");
  const [clubNameSaving, setClubNameSaving] = useState(false);
  const [clubNameError, setClubNameError] = useState("");

  // Flexible Pricing Rules modal
  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [pricingTargetTableId, setPricingTargetTableId] = useState("");
  const [minMinutesInput, setMinMinutesInput] = useState("0");
  const [peakRateInput, setPeakRateInput] = useState("");
  const [peakStartInput, setPeakStartInput] = useState("17");
  const [peakEndInput, setPeakEndInput] = useState("23");
  const [extraPlayerInput, setExtraPlayerInput] = useState("0");
  const [pricingSaving, setPricingSaving] = useState(false);
  const [pricingError, setPricingError] = useState("");

  // SaaS Plan / Security PINs modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planSaving, setPlanSaving] = useState(false);
  const [newWorkerPin, setNewWorkerPin] = useState("");
  const [newOwnerPin, setNewOwnerPin] = useState("");
  const [newOwnerPassword, setNewOwnerPassword] = useState("");
  const [planNotice, setPlanNotice] = useState("");

  // Owner Profile, Support & Feedback/Issue modal
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Collapsible / Windowed Owner Sections (reduces scrolling)
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [tablesModalOpen, setTablesModalOpen] = useState(false);
  const [selectedTableFilter, setSelectedTableFilter] = useState<string | null>(
    null
  );
  const [profileTab, setProfileTab] = useState<
    "profile" | "support" | "report"
  >("profile");
  const [profileNameInput, setProfileNameInput] = useState("");
  const [profileEmailInput, setProfileEmailInput] = useState("");
  const [profilePhoneInput, setProfilePhoneInput] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");
  const [profileError, setProfileError] = useState("");
  const [ticketType, setTicketType] = useState<"feedback" | "issue">("issue");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [ticketSaving, setTicketSaving] = useState(false);
  const [ticketNotice, setTicketNotice] = useState("");
  const [ticketError, setTicketError] = useState("");

  // WhatsApp Retention Broadcast state
  const [broadcastMessage, setBroadcastMessage] = useState(
    "Hey {name}! Happy Hours at {club} today — come break a frame and enjoy priority table rates!"
  );
  const [sentKeys, setSentKeys] = useState<string[]>([]);
  const [copiedEod, setCopiedEod] = useState(false);
  const [toast, setToast] = useState<GlassToastState>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(
    message: string,
    tone: "success" | "error" | "info" = "success"
  ) {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }

  function getAuthHeaders(
    overridePin?: string | null,
    overrideToken?: string | null
  ): Record<string, string> {
    const t = overrideToken !== undefined ? overrideToken : ownerToken;
    const p = overridePin !== undefined ? overridePin : pin;
    if (t) return { "x-owner-token": t };
    if (p) return { "x-owner-pin": p };
    return {};
  }

  const loadSummary = useCallback(
    async (
      activePin: string | null,
      activeRange: RangeMode,
      activeDate: string,
      activeToken?: string | null
    ): Promise<boolean> => {
      const reqId = ++summaryReqSeqRef.current;
      setRefreshing(true);
      try {
        const params = new URLSearchParams({
          range: activeRange,
          tzOffset: String(new Date().getTimezoneOffset()),
        });
        if (activeRange === "today" && activeDate) {
          params.set("date", activeDate);
        }
        if (clubKey) {
          params.set("clubKey", clubKey);
        }
        const headers: Record<string, string> = activeToken
          ? { "x-owner-token": activeToken }
          : activePin
          ? { "x-owner-pin": activePin }
          : {};
        const { ok, status, data: resData } = await fetchJson<OwnerResponse>(
          `/api/owner/summary?${params.toString()}`,
          {
            headers,
            cache: "no-store",
          }
        );

        // Discard stale responses from superseded date/range requests or after lock.
        if (reqId !== summaryReqSeqRef.current) {
          return false;
        }

        if (status === 401 || status === 429) {
          if (status === 401) {
            sessionStorage.removeItem(storageKey);
            sessionStorage.removeItem(tokenStorageKey);
            setPin(null);
            setOwnerToken(null);
            setPinInput("");
          }
          setAuthError(
            resData.error ||
              (status === 429
                ? "Too many wrong PIN attempts. Please wait."
                : "Wrong Owner PIN. Please try again.")
          );
          setTimeout(() => pinInputRef.current?.focus(), 0);
          return false;
        }

        if (!ok) {
          const msg = resData.error || "Failed to load owner summary";
          setLoadError(msg);
          setAuthError(msg);
          return false;
        }

        setData(resData);
        if (resData.serverNow) {
          setOffsetMs(new Date(resData.serverNow).getTime() - Date.now());
        }
        setAuthError("");
        setLoadError("");
        return true;
      } catch (e: unknown) {
        if (reqId !== summaryReqSeqRef.current) {
          return false;
        }
        const msg =
          e instanceof Error ? e.message : "Failed to load owner summary";
        setLoadError(msg);
        setAuthError(msg);
        return false;
      } finally {
        if (reqId === summaryReqSeqRef.current) {
          setRefreshing(false);
        }
      }
    },
    [clubKey, storageKey, tokenStorageKey]
  );

  useEffect(() => {
    let cancelled = false;
    const restore = setTimeout(() => {
      const todayStr = getLocalTodayString();
      setSelectedDate(todayStr);
      setNowMs(Date.now());
      const savedToken = sessionStorage.getItem(tokenStorageKey);
      const savedPin = sessionStorage.getItem(storageKey);
      if (!savedToken && !savedPin) {
        setRestoring(false);
        return;
      }
      void loadSummary(savedPin, "today", todayStr, savedToken).then(
        (verified) => {
          if (cancelled) return;
          if (verified) {
            skipInitialSyncRef.current = true;
            if (savedToken) setOwnerToken(savedToken);
            if (savedPin) setPin(savedPin);
          }
          setRestoring(false);
        }
      );
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(restore);
    };
  }, [storageKey, tokenStorageKey, loadSummary]);

  useEffect(() => {
    if (!pin && !ownerToken) return;
    let initial: ReturnType<typeof setTimeout> | null = null;
    if (skipInitialSyncRef.current) {
      skipInitialSyncRef.current = false;
    } else {
      initial = setTimeout(() => {
        void loadSummary(pin, range, selectedDate, ownerToken);
      }, 0);
    }
    const poll = setInterval(() => {
      void loadSummary(pin, range, selectedDate, ownerToken);
    }, 10000);
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      if (initial) clearTimeout(initial);
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [pin, ownerToken, range, selectedDate, loadSummary]);

  function lockOwnerVault() {
    ++summaryReqSeqRef.current;
    sessionStorage.removeItem(storageKey);
    sessionStorage.removeItem(tokenStorageKey);
    sessionStorage.removeItem("framely_owner_pin_default");
    sessionStorage.removeItem("framely_owner_token_default");
    if (data?.club?.slug) {
      sessionStorage.removeItem(`framely_owner_pin_${data.club.slug}`);
      sessionStorage.removeItem(`framely_owner_token_${data.club.slug}`);
    }
    setPin(null);
    setOwnerToken(null);
    setPinInput("");
    setData(null);
  }

  function handleOpenStaffVault(targetHref: string) {
    lockOwnerVault();
    router.push(targetHref);
  }

  async function submitOwnerPin(rawPin: string) {
    const cleaned = rawPin.trim();
    if (cleaned.length !== 4 || unlocking) return;
    setUnlocking(true);
    setAuthError("");
    const verified = await loadSummary(cleaned, range, selectedDate);
    if (verified) {
      sessionStorage.setItem(storageKey, cleaned);
      setPin(cleaned);
    }
    setUnlocking(false);
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    await submitOwnerPin(pinInput);
  }

  function openCreateModal() {
    setEditingTable(null);
    const count = data?.tableBreakdown.length ?? 0;
    setFormLabel(`Table ${count + 1}`);
    setFormRate("140");
    setModalError("");
    setTableModalOpen(true);
  }

  function openEditModal(tbl: TableBreakdown) {
    setEditingTable(tbl);
    setFormLabel(tbl.label);
    setFormRate(String(tbl.rate_per_min || 140));
    setModalError("");
    setTableModalOpen(true);
  }

  async function handleSaveTable(e: React.FormEvent) {
    e.preventDefault();
    if (!pin && !ownerToken) return;
    setSavingTable(true);
    setModalError("");

    try {
      const isEdit = Boolean(editingTable);
      const { ok, data: resData } = await fetchJson("/api/owner/tables", {
        method: isEdit ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(
          isEdit
            ? {
                tableId: editingTable!.tableId,
                label: formLabel.trim(),
                ratePerHour: Number(formRate),
              }
            : {
                clubId: data?.club?.id,
                clubKey,
                label: formLabel.trim(),
                ratePerHour: Number(formRate),
              }
        ),
      });

      if (!ok) {
        setModalError(resData.error || "Failed to save table");
        return;
      }

      setTableModalOpen(false);
      await loadSummary(pin, range, selectedDate, ownerToken);
      showToast(isEdit ? "Table updated" : "Table added");
    } catch (e: unknown) {
      setModalError(e instanceof Error ? e.message : "Failed to save table");
    } finally {
      setSavingTable(false);
    }
  }

  async function handleDeleteTable() {
    if ((!pin && !ownerToken) || !editingTable) return;
    setSavingTable(true);
    setModalError("");

    try {
      const { ok, data: resData } = await fetchJson("/api/owner/tables", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ tableId: editingTable.tableId }),
      });

      if (!ok) {
        setModalError(resData.error || "Failed to remove table");
        return;
      }

      setTableModalOpen(false);
      await loadSummary(pin, range, selectedDate, ownerToken);
      showToast("Table removed", "info");
    } catch (e: unknown) {
      setModalError(
        e instanceof Error ? e.message : "Failed to remove table"
      );
    } finally {
      setSavingTable(false);
    }
  }

  function openUpiModal() {
    setUpiClubName(data?.club?.name || data?.clubName || "Snooker Club");
    setUpiIdInput(data?.club?.upi_id || "");
    setUpiPasteInput("");
    setUpiError("");
    setUpiNotice("");
    setUpiModalOpen(true);
  }

  async function handleQrImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpiError("");
    setUpiNotice("");

    try {
      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts?: { formats?: string[] }) => {
            detect: (
              img: ImageBitmapSource
            ) => Promise<Array<{ rawValue?: string }>>;
          };
        }
      ).BarcodeDetector;

      if (!DetectorCtor) {
        setUpiError(
          "Auto-scan from image is not supported in this browser — enter your UPI ID or paste your upi:// link below."
        );
        return;
      }

      const bitmap = await createImageBitmap(file);
      const detector = new DetectorCtor({ formats: ["qr_code"] });
      const results = await detector.detect(bitmap);
      const raw = results[0]?.rawValue ?? "";
      const parsed = parseUpiUri(raw);
      if (!parsed.upiId) {
        setUpiError(
          "Could not find a valid UPI ID inside that QR image. Please enter it manually."
        );
        return;
      }
      setUpiIdInput(parsed.upiId);
      if (parsed.payeeName) setUpiClubName(parsed.payeeName);
      setUpiNotice(`Extracted UPI ID: ${parsed.upiId}`);
    } catch {
      setUpiError("Could not read QR image. Enter your UPI ID manually.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleSaveUpi(e: React.FormEvent) {
    e.preventDefault();
    if (!pin) return;
    const cleanedUpi = upiIdInput.trim();
    const cleanedName = upiClubName.trim();

    if (!isValidUpiId(cleanedUpi)) {
      setUpiError(
        "Enter a valid UPI ID (e.g. merchant@okaxis or 9876543210@ybl)."
      );
      return;
    }

    setUpiSaving(true);
    setUpiError("");
    setUpiNotice("");
    try {
      const { ok, data: resData } = await fetchJson("/api/owner/club", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          clubId: data?.club?.id,
          clubKey,
          name: cleanedName,
          upiId: cleanedUpi,
        }),
      });
      if (!ok) {
        setUpiError(resData.error || "Failed to save UPI settings");
        return;
      }
      setUpiModalOpen(false);
      await loadSummary(pin, range, selectedDate, ownerToken);
    } catch (err: unknown) {
      setUpiError(
        err instanceof Error ? err.message : "Failed to save UPI settings"
      );
    } finally {
      setUpiSaving(false);
    }
  }

  function openClubNameModal() {
    setClubNameInput(data?.club?.name || data?.clubName || "");
    setClubNameError("");
    setClubNameModalOpen(true);
  }

  async function handleSaveClubName(e: React.FormEvent) {
    e.preventDefault();
    if (!pin && !ownerToken) return;
    const cleaned = clubNameInput.trim();
    if (!cleaned) {
      setClubNameError("Club name is required.");
      return;
    }

    setClubNameSaving(true);
    setClubNameError("");
    try {
      const { ok, data: resData } = await fetchJson("/api/owner/club", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          clubId: data?.club?.id,
          clubKey,
          name: cleaned,
        }),
      });
      if (!ok) {
        setClubNameError(resData.error || "Failed to update club name");
        return;
      }
      setClubNameModalOpen(false);
      await loadSummary(pin, range, selectedDate, ownerToken);
    } catch (err: unknown) {
      setClubNameError(
        err instanceof Error ? err.message : "Failed to update club name"
      );
    } finally {
      setClubNameSaving(false);
    }
  }

  function openPricingModal() {
    const p = data?.pricing;
    setPricingTargetTableId("");
    setMinMinutesInput(String(p?.minMinutes ?? 0));
    setPeakRateInput(p?.peakRate ? String(p.peakRate) : "");
    setPeakStartInput(String(p?.peakStartHour ?? 17));
    setPeakEndInput(String(p?.peakEndHour ?? 23));
    setExtraPlayerInput(String(p?.extraPlayerRate ?? 0));
    setPricingError("");
    setPricingModalOpen(true);
  }

  async function handleSavePricing(e: React.FormEvent) {
    e.preventDefault();
    if (!pin && !ownerToken) return;
    setPricingSaving(true);
    setPricingError("");

    try {
      const { ok, data: resData } = await fetchJson("/api/owner/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          clubId: data?.club?.id,
          clubKey,
          tableId: pricingTargetTableId || undefined,
          pricing: {
            minMinutes: Number(minMinutesInput || 0),
            peakRate: peakRateInput.trim() ? Number(peakRateInput) : null,
            peakStartHour: Number(peakStartInput || 17),
            peakEndHour: Number(peakEndInput || 23),
            extraPlayerRate: Number(extraPlayerInput || 0),
          },
        }),
      });
      if (!ok) {
        setPricingError(resData.error || "Failed to save pricing rules");
        return;
      }
      setPricingModalOpen(false);
      await loadSummary(pin, range, selectedDate, ownerToken);
    } catch (err: unknown) {
      setPricingError(
        err instanceof Error ? err.message : "Failed to save pricing rules"
      );
    } finally {
      setPricingSaving(false);
    }
  }

  async function handleUpdatePlanOrPins(payload: Record<string, unknown>) {
    if (!pin && !ownerToken) return;
    setPlanSaving(true);
    setPlanNotice("");
    try {
      const { ok, data: resData } = await fetchJson("/api/owner/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          clubId: data?.club?.id,
          clubKey,
          ...payload,
        }),
      });
      if (!ok) {
        setPlanNotice(resData.error || "Update failed");
        return;
      }
      if (typeof payload.ownerPin === "string" && /^\d{4}$/.test(payload.ownerPin)) {
        sessionStorage.setItem(storageKey, payload.ownerPin);
        setPin(payload.ownerPin);
        setNewOwnerPin("");
      }
      if (typeof payload.workerPin === "string") setNewWorkerPin("");
      if (typeof payload.ownerPassword === "string") setNewOwnerPassword("");
      setPlanNotice("Security settings updated cleanly.");
      await loadSummary(
        typeof payload.ownerPin === "string" ? payload.ownerPin : pin,
        range,
        selectedDate,
        ownerToken
      );
    } finally {
      setPlanSaving(false);
    }
  }

  function openProfileModal(initialTab: "profile" | "support" | "report" = "profile") {
    setProfileTab(initialTab);
    setProfileNameInput(data?.ownerProfile?.ownerName || "");
    setProfileEmailInput(data?.ownerProfile?.email || "");
    setProfilePhoneInput(data?.ownerProfile?.phone || "");
    setProfileNotice("");
    setProfileError("");
    setTicketNotice("");
    setTicketError("");
    setProfileModalOpen(true);
  }

  async function handleSaveOwnerProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!pin && !ownerToken) return;
    setProfileSaving(true);
    setProfileError("");
    setProfileNotice("");
    try {
      const { ok, data: resData } = await fetchJson("/api/owner/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          clubId: data?.club?.id,
          clubKey,
          ownerName: profileNameInput.trim(),
          ownerEmail: profileEmailInput.trim(),
          ownerPhone: profilePhoneInput.trim(),
        }),
      });
      if (!ok) {
        setProfileError(resData.error || "Failed to update profile");
        return;
      }
      setProfileNotice("Owner profile details saved.");
      await loadSummary(pin, range, selectedDate, ownerToken);
    } catch (err: unknown) {
      setProfileError(
        err instanceof Error ? err.message : "Failed to update profile"
      );
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleSubmitSupportTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!pin && !ownerToken) return;
    setTicketSaving(true);
    setTicketError("");
    setTicketNotice("");
    try {
      const { ok, data: resData } = await fetchJson("/api/owner/support", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          clubId: data?.club?.id,
          clubKey,
          type: ticketType,
          subject: ticketSubject.trim(),
          message: ticketMessage.trim(),
        }),
      });
      if (!ok) {
        setTicketError(resData.error || "Failed to submit message");
        return;
      }
      setTicketSubject("");
      setTicketMessage("");
      setTicketNotice(
        ticketType === "issue"
          ? "Issue reported! Framely Support has logged your report."
          : "Thank you for your feedback! Sent to Framely Admin."
      );
      await loadSummary(pin, range, selectedDate, ownerToken);
    } catch (err: unknown) {
      setTicketError(
        err instanceof Error ? err.message : "Failed to submit message"
      );
    } finally {
      setTicketSaving(false);
    }
  }

  if (restoring && !pin && !ownerToken) {
    return <ConsoleSkeleton variant="owner" />;
  }

  if (!pin && !ownerToken) {
    return (
      <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden p-5 text-white">
        <form
          onSubmit={handleUnlock}
          className="liquid-glass relative w-full max-w-sm space-y-5 rounded-[2rem] border-amber-400/25 p-6 sm:p-7 animate-fade-up"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-300/35 bg-gradient-to-br from-amber-400 via-amber-600 to-amber-950 shadow-lg">
              <ShieldCheck className="h-5 w-5 text-amber-100" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300">
                Anti-Skimming Vault
              </p>
              <h1 className="text-2xl font-bold tracking-tight">Owner PIN</h1>
            </div>
          </div>

          <PinKeypad
            accent="amber"
            value={pinInput}
            onChange={setPinInput}
            onComplete={(completed) => void submitOwnerPin(completed)}
            disabled={unlocking}
            label="4-Digit Owner PIN"
            inputRef={pinInputRef}
          />

          {authError && (
            <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-center text-xs text-red-200">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={unlocking || pinInput.length < 4}
            className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-300/40 bg-gradient-to-r from-amber-400 to-orange-400 py-3.5 font-bold text-zinc-950 shadow-lg transition active:scale-[0.98] disabled:opacity-50"
          >
            {unlocking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Unlock className="h-4 w-4" />
            )}
            Unlock Owner View
          </button>

          <p className="text-center text-[11px] text-zinc-400">
            Forgot PIN or opening from a new device?{" "}
            <Link
              href="/login"
              className="font-semibold text-amber-300 whitespace-nowrap hover:underline"
            >
              Sign in at /login →
            </Link>
          </p>
        </form>
      </main>
    );
  }

  const summary = data?.summary ?? {
    cashTotal: 0,
    cashCount: 0,
    upiTotal: 0,
    upiCount: 0,
    totalRevenue: 0,
    paidCount: 0,
    cancelledCount: 0,
    openCount: 0,
    auditCount: 0,
  };

  const cashPct =
    summary.totalRevenue > 0
      ? Math.round((summary.cashTotal / summary.totalRevenue) * 100)
      : 0;
  const upiPct = summary.totalRevenue > 0 ? 100 - cashPct : 0;

  const visibleSessions = (data?.sessions ?? []).filter((s) => {
    if (sessionFilter === "paid") return s.status === "paid";
    if (sessionFilter === "cancelled") return s.status === "cancelled";
    return true;
  });

  const contactsWithPhone = (data?.contacts ?? []).filter((c) => Boolean(c.phone));
  const navSlug = clubKey || data?.club?.slug || "";
  const staffHref = navSlug ? `/c/${navSlug}/staff` : "/staff";
  const leaderboardHref = navSlug
    ? `/c/${navSlug}/leaderboard`
    : "/leaderboard";
  const sub = data?.subscription;

  const periodLabel =
    range === "7d"
      ? "Last 7 Days"
      : range === "30d"
      ? "Last 30 Days"
      : range === "all"
      ? "All Time"
      : selectedDate || "Today";
  const topTable = [...(data?.tableBreakdown ?? [])].sort(
    (a, b) => b.totalRevenue - a.totalRevenue
  )[0];
  const latestShift = data?.shifts?.handovers?.[0] ?? null;
  const shiftLine = latestShift
    ? latestShift.countedCash === null
      ? `🧾 Last Shift (${latestShift.staffName}): Expected Cash ₹${latestShift.expectedCash.toFixed(0)} · Drawer count skipped`
      : `🧾 Last Shift (${latestShift.staffName}): Counted ₹${latestShift.countedCash.toFixed(0)} vs ₹${latestShift.expectedCash.toFixed(0)} (${latestShift.variance && Math.abs(latestShift.variance) >= 1 ? `${latestShift.variance > 0 ? "+" : "-"}₹${Math.abs(latestShift.variance).toFixed(0)}` : "Exact Match ✓"})`
    : null;

  const eodSummaryLines = [
    `*${data?.clubName || "Snooker Club"} — EOD Summary*`,
    `Period: ${periodLabel}`,
    ``,
    `Total Collection: *₹${summary.totalRevenue.toFixed(2)}* (${summary.paidCount} settled frames)`,
    `• Cash: ₹${summary.cashTotal.toFixed(2)} (${summary.cashCount} frames · ${cashPct}%)`,
    `• UPI: ₹${summary.upiTotal.toFixed(2)} (${summary.upiCount} frames · ${upiPct}%)`,
    `• Cancelled: ${summary.cancelledCount} · Open Now: ${summary.openCount}`,
    topTable && topTable.totalRevenue > 0
      ? `• Top Table: ${topTable.label} (₹${topTable.totalRevenue.toFixed(2)})`
      : null,
    shiftLine,
  ].filter(Boolean);
  const eodSummaryText = eodSummaryLines.join("\n");
  const ownerWaDigits = data?.ownerProfile?.phone
    ? toWhatsAppDigits(data.ownerProfile.phone)
    : "";
  const eodWhatsappHref = ownerWaDigits
    ? `https://wa.me/${ownerWaDigits}?text=${encodeURIComponent(eodSummaryText)}`
    : `https://wa.me/?text=${encodeURIComponent(eodSummaryText)}`;

  async function handleCopyEodSummary() {
    const copied = await copyTextToClipboard(eodSummaryText);
    if (copied) {
      setCopiedEod(true);
      showToast("WhatsApp EOD summary copied!");
      setTimeout(() => setCopiedEod(false), 2000);
    } else {
      showToast("Copy blocked on this browser context", "error");
    }
  }

  const localToday = getLocalTodayString();
  const isTodaySelected = !selectedDate || selectedDate >= localToday;

  return (
    <main className="snooker-baize-bg relative min-h-screen overflow-x-clip px-4 pt-6 pb-24 text-white sm:px-8 sm:py-10">
      <GlassToast toast={toast} onDismiss={() => setToast(null)} />
      <div className="relative mx-auto max-w-6xl space-y-6 sm:space-y-8 animate-fade-up">
        {/* Header — Clean, breathable top bar with Profile at top-left */}
        <header className="liquid-glass flex flex-col gap-4 rounded-3xl p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={() => openProfileModal("profile")}
              className="group inline-flex shrink-0 items-center gap-2.5 rounded-2xl border border-[#f3d59b]/40 bg-gradient-to-br from-[#d4af37]/20 to-amber-500/10 p-2 sm:px-3.5 sm:py-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#f3d59b]/70 hover:bg-[#d4af37]/25 active:scale-95"
              title="Owner Profile, Support & Issue Report"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#f3d59b]/50 bg-[#d4af37]/25 text-[#f8e6bd] transition-transform duration-200 group-hover:scale-105">
                <UserCircle className="h-5 w-5" />
              </span>
              <span className="hidden sm:block">
                <span className="block text-[9px] font-semibold uppercase tracking-widest text-[#f3d59b]">
                  Account
                </span>
                <span className="block text-xs font-bold text-white">
                  {data?.ownerProfile?.ownerName?.split(" ")[0] || "Profile"}
                </span>
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300 sm:text-[11px] sm:tracking-[0.2em]">
                  {data?.clubName || "Snooker Club"} · Owner Vault
                </p>
                <button
                  type="button"
                  onClick={openClubNameModal}
                  title="Change Club Name"
                  className="shrink-0 rounded-md p-1 text-amber-300/80 transition hover:bg-white/10 hover:text-amber-200"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              </div>
              <h1 className="font-luxury truncate text-[1.45rem] font-semibold tracking-tight sm:text-3xl">
                Executive Command
              </h1>
            </div>
          </div>

          <div
            className={`grid gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 ${
              sub ? "grid-cols-3" : "grid-cols-2"
            }`}
          >
            {sub && (
              <button
                type="button"
                onClick={() => {
                  setPlanNotice("");
                  setPlanModalOpen(true);
                }}
                className={`liquid-pill inline-flex items-center justify-center gap-1.5 rounded-2xl sm:rounded-xl px-2.5 py-2.5 sm:px-3.5 sm:py-2 text-xs font-semibold whitespace-nowrap transition active:scale-95 ${
                  sub.planStatus === "expired"
                    ? "border-rose-400/45 bg-rose-500/20 text-rose-200"
                    : sub.planStatus === "active"
                    ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                    : "border-amber-400/35 bg-amber-500/15 text-amber-200"
                }`}
              >
                <Crown className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {sub.planStatus === "active"
                    ? "Pro Active"
                    : sub.planStatus === "expired"
                    ? "Trial Expired"
                    : `Trial · ${sub.daysLeft}d`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadSummary(pin, range, selectedDate, ownerToken)}
              className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-2xl sm:rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 active:scale-95"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 text-emerald-300 ${
                  refreshing ? "animate-spin" : ""
                }`}
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={lockOwnerVault}
              className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-2xl sm:rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 active:scale-95"
            >
              <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span>Lock</span>
            </button>
          </div>
        </header>

        {/* Club Management Tools + Range Filter Strip — organized symmetric mobile dock */}
        <section className="liquid-glass-subtle space-y-3 rounded-3xl p-3.5 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:space-y-0 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={openCreateModal}
              className="glass-shimmer col-span-2 inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-300/45 bg-gradient-to-r from-emerald-500/25 via-emerald-500/15 to-teal-500/20 px-4 py-2.5 text-xs font-semibold text-emerald-100 shadow-lg shadow-emerald-950/25 transition-all duration-200 hover:from-emerald-500/35 hover:to-teal-500/30 active:scale-[0.98] sm:col-span-1 sm:rounded-xl sm:py-2"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-300" />
              Add Table
            </button>
            <button
              type="button"
              onClick={openUpiModal}
              className="liquid-pill inline-flex items-center justify-center gap-2 rounded-2xl border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.98] sm:rounded-xl sm:px-4 sm:py-2"
            >
              <QrCode className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>UPI &amp; QR</span>
            </button>
            <button
              type="button"
              onClick={openPricingModal}
              className="liquid-pill inline-flex items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-zinc-100 transition hover:bg-white/10 active:scale-[0.98] sm:rounded-xl sm:px-4 sm:py-2"
            >
              <Sliders className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              <span>Pricing Rules</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenStaffVault(staffHref)}
              className="liquid-pill inline-flex items-center justify-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-zinc-100 transition hover:bg-white/10 active:scale-[0.98] sm:rounded-xl sm:px-4 sm:py-2"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              <span>Staff View</span>
            </button>
            <Link
              href={leaderboardHref}
              className="liquid-pill inline-flex items-center justify-center gap-2 rounded-2xl border-[#f3d59b]/25 bg-[#d4af37]/10 px-3.5 py-2.5 text-xs font-semibold text-[#f3d59b] transition hover:bg-[#d4af37]/20 active:scale-[0.98] sm:rounded-xl sm:px-4 sm:py-2"
            >
              <Trophy className="h-3.5 w-3.5 shrink-0 text-[#d4af37]" />
              <span>Leaderboard</span>
            </Link>
          </div>

          <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3 sm:flex-row sm:items-center sm:border-t-0 sm:pt-0">
            <div className="liquid-pill grid w-full grid-cols-4 rounded-2xl p-1 sm:inline-flex sm:w-auto">
              {(
                [
                  { id: "today", label: "Day" },
                  { id: "7d", label: "Weekly" },
                  { id: "30d", label: "Monthly" },
                  { id: "all", label: "All Time" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setRange(opt.id)}
                  className={`rounded-xl px-1.5 py-2 text-center text-[11px] font-semibold whitespace-nowrap transition sm:px-3.5 sm:py-1.5 sm:text-xs ${
                    range === opt.id
                      ? "bg-amber-400/25 text-amber-200 shadow-inner"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {range === "today" && (
              <div className="liquid-pill flex w-full items-center justify-between gap-1 rounded-2xl p-1 text-xs text-zinc-200 sm:inline-flex sm:w-auto sm:rounded-xl">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDate(
                      shiftDateString(selectedDate || localToday, -1)
                    )
                  }
                  aria-label="Previous day"
                  title="Previous day"
                  className="rounded-xl p-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-white active:scale-90"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <label className="inline-flex flex-1 items-center justify-center gap-1.5 px-2 py-1 sm:flex-none">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <input
                    type="date"
                    max={localToday}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-transparent font-pricing text-xs font-medium text-white outline-none [color-scheme:dark]"
                  />
                </label>
                {!isTodaySelected && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(localToday)}
                    className="rounded-lg bg-amber-400/20 px-2 py-1 text-[10px] font-semibold text-amber-200 transition hover:bg-amber-400/30"
                  >
                    Today
                  </button>
                )}
                <button
                  type="button"
                  disabled={isTodaySelected}
                  onClick={() =>
                    setSelectedDate(
                      shiftDateString(selectedDate || localToday, 1)
                    )
                  }
                  aria-label="Next day"
                  title="Next day"
                  className="rounded-xl p-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-white active:scale-90 disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </section>

        {sub && !sub.isActiveOrTrial && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-5 py-3.5 text-xs text-rose-100">
            <span>
              Subscription status is <strong className="uppercase">{sub.planStatus}</strong>. New player sessions and table additions are paused until activated by Framely Admin.
            </span>
          </div>
        )}

        {loadError && (
          <p className="rounded-2xl border border-red-400/30 bg-red-500/15 px-4 py-3 text-sm text-red-200">
            {loadError}
          </p>
        )}

        {/* Revenue & Anti-Skimming KPI Cards */}
        <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 sm:gap-5">
          <div className="liquid-glass rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between gap-1 text-zinc-400">
              <span className="truncate text-[10px] uppercase tracking-[0.12em] sm:text-[11px] sm:tracking-wider">
                Total Collection
              </span>
              <IndianRupee className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            </div>
            <p className="font-pricing mt-1.5 text-xl font-semibold text-white tabular-nums sm:text-2xl">
              ₹{summary.totalRevenue.toFixed(2)}
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              {summary.paidCount} settled sessions
            </p>
          </div>

          <div className="liquid-glass rounded-2xl border-emerald-400/25 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-1 text-emerald-300/80">
              <span className="truncate text-[10px] uppercase tracking-[0.12em] sm:text-[11px] sm:tracking-wider">
                Cash
              </span>
              <Banknote className="h-3.5 w-3.5 shrink-0" />
            </div>
            <p className="font-pricing mt-1.5 text-xl font-semibold text-emerald-300 tabular-nums sm:text-2xl">
              ₹{summary.cashTotal.toFixed(2)}
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              {summary.cashCount} frames · {cashPct}%
            </p>
          </div>

          <div className="liquid-glass rounded-2xl border-sky-400/25 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-1 text-sky-300/80">
              <span className="truncate text-[10px] uppercase tracking-[0.12em] sm:text-[11px] sm:tracking-wider">
                UPI
              </span>
              <QrCode className="h-3.5 w-3.5 shrink-0" />
            </div>
            <p className="font-pricing mt-1.5 text-xl font-semibold text-sky-300 tabular-nums sm:text-2xl">
              ₹{summary.upiTotal.toFixed(2)}
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              {summary.upiCount} frames · {upiPct}%
            </p>
          </div>

          <div
            className={`liquid-glass rounded-2xl p-4 sm:p-6 ${
              summary.cancelledCount > 0
                ? "border-rose-400/40 bg-rose-500/10"
                : ""
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-rose-300/90">
              <span className="truncate text-[10px] uppercase tracking-[0.12em] sm:text-[11px] sm:tracking-wider">
                Cancelled
              </span>
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            </div>
            <p className="font-pricing mt-1.5 text-xl font-semibold text-rose-300 tabular-nums sm:text-2xl">
              {summary.cancelledCount}
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              {summary.openCount} open now
            </p>
          </div>
        </section>

        {/* Gross Revenue Chart (Single Day / Weekly / Monthly / All Time) */}
        <OwnerRevenueChart
          sessions={data?.sessions ?? []}
          range={range}
          selectedDate={selectedDate}
        />

        {/* Highlighted Primary Action Windows (Reduces Scrolling) */}
        <section className="grid gap-5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setCollectionModalOpen(true)}
            className="glass-shimmer luxury-vault luxury-vault-glow group flex items-center justify-between gap-4 rounded-[2rem] border-[#f3d59b]/45 p-7 sm:p-8 text-left transition-all duration-300 hover:-translate-y-1 active:scale-[0.985]"
          >
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f3d59b]/40 bg-[#d4af37]/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#f8e6bd]">
                <Banknote className="h-3.5 w-3.5 text-[#d4af37]" />
                Cash Collection & Ledger
              </span>
              <h2 className="font-luxury text-2xl font-semibold text-white">
                ₹{summary.totalRevenue.toFixed(2)}{" "}
                <span className="font-sans text-xs font-normal text-zinc-300">
                  ({summary.paidCount} paid)
                </span>
              </h2>
              <p className="text-xs text-zinc-300">
                Open Cash vs. UPI split, Audit Trail, Sessions, Contacts & Shift
                Reconciliation
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#f3d59b]/45 bg-[#d4af37]/20 text-[#f8e6bd] transition-transform duration-300 group-hover:translate-x-1">
              <ArrowRight className="h-5 w-5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedTableFilter(null);
              setTablesModalOpen(true);
            }}
            className="glass-shimmer liquid-glass group flex items-center justify-between gap-4 rounded-[2rem] border-emerald-400/45 bg-gradient-to-br from-emerald-500/20 via-emerald-950/40 to-teal-500/15 p-7 sm:p-8 text-left shadow-[0_20px_45px_-15px_rgba(16,185,129,0.3)] transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300/70 active:scale-[0.985]"
          >
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-200">
                <Users className="h-3.5 w-3.5 text-emerald-300" />
                Tables, Revenue & Players
              </span>
              <h2 className="font-luxury text-2xl font-semibold text-white">
                {data?.tableBreakdown.length ?? 0} Tables{" "}
                <span className="font-sans text-xs font-semibold text-emerald-300">
                  · {summary.openCount} live now
                </span>
              </h2>
              <p className="text-xs text-zinc-300">
                Inspect table earnings, live timers & complete player details
                for each table
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-emerald-300/45 bg-emerald-500/25 text-emerald-100 transition-transform duration-300 group-hover:translate-x-1">
              <ArrowRight className="h-5 w-5" />
            </span>
          </button>
        </section>

        {/* 1-Tap WhatsApp End-of-Day Summary Bar */}
        <section className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-3xl border-emerald-400/20 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
              Closing Report · {periodLabel}
            </p>
            <p className="text-xs text-zinc-300">
              1-tap WhatsApp summary with Cash vs. UPI, cancelled count &amp; shift variance.
            </p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <a
              href={eodWhatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-shimmer inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-300/40 bg-gradient-to-r from-emerald-500/25 to-teal-500/20 px-4 py-2 text-xs font-semibold text-emerald-100 transition hover:from-emerald-500/35 hover:to-teal-500/30 active:scale-[0.98] sm:flex-none"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-300" />
              WhatsApp EOD Summary
            </a>
            <button
              type="button"
              onClick={() => void handleCopyEodSummary()}
              className="liquid-pill inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 active:scale-95"
              title="Copy formatted EOD summary"
            >
              {copiedEod ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Compact Live Floor Strip on First Page */}
        {(data?.tableBreakdown.length ?? 0) > 0 && (
          <section className="liquid-glass rounded-3xl p-4 space-y-2.5">
            <div className="flex items-center justify-between px-1 text-xs">
              <span className="font-semibold uppercase tracking-wider text-zinc-300">
                Live Floor Quick View
              </span>
              <span className="text-[11px] text-zinc-400">
                Tap any table to open its revenue & player history
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {data?.tableBreakdown.map((tbl) => {
                const active = tbl.activeSession;
                return (
                  <button
                    key={tbl.tableId}
                    type="button"
                    onClick={() => {
                      setSelectedTableFilter(tbl.tableId);
                      setTablesModalOpen(true);
                    }}
                    className={`liquid-pill inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 ${
                      active?.is_paused
                        ? "border-sky-400/45 bg-sky-500/15 text-sky-100"
                        : active
                        ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-100"
                        : "text-zinc-300 hover:bg-white/10"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        active?.is_paused
                          ? "bg-sky-400"
                          : active
                          ? "bg-emerald-400 animate-pulse"
                          : "bg-zinc-500"
                      }`}
                    />
                    <span>{tbl.label}</span>
                    {active?.player_name && (
                      <span className="text-[11px] text-zinc-300">
                        · {active.player_name}
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-[#f3d59b]">
                      ₹{tbl.totalRevenue.toFixed(0)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Modal Window 1: Cash Collection, Shifts & Audit Ledger */}
        {collectionModalOpen && (
          <div
            className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-md sm:items-center sm:p-4"
            onClick={() => setCollectionModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-sheet-up luxury-vault max-h-[90vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-[2rem] border-[#f3d59b]/35 p-5 sm:p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f3d59b]">
                    {data?.clubName || "Club"} · Financial Ledger
                  </p>
                  <h2 className="font-luxury text-2xl font-semibold text-white">
                    Cash Collection, Sessions & Audit
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCollectionModalOpen(false)}
                  className="liquid-pill rounded-full p-2 text-zinc-300 hover:text-white"
                  aria-label="Close Cash Collection window"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Cash vs UPI Split Bar */}
              <div className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
                  <span className="text-emerald-300">
                    Cash: ₹{summary.cashTotal.toFixed(2)} ({cashPct}%)
                  </span>
                  <span className="font-bold text-white">
                    Total: ₹{summary.totalRevenue.toFixed(2)}
                  </span>
                  <span className="text-sky-300">
                    UPI: ₹{summary.upiTotal.toFixed(2)} ({upiPct}%)
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                    style={{ width: `${cashPct}%` }}
                  />
                  <div
                    className="bg-gradient-to-r from-sky-400 to-blue-500 transition-all duration-500"
                    style={{ width: `${upiPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <a
                    href={eodWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-300" />
                    Send WhatsApp EOD Report
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyEodSummary()}
                    className="liquid-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-white/10"
                  >
                    {copiedEod ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Summary
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Audit Log / Sessions / Contacts / Shifts Tabs */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="liquid-pill inline-flex flex-wrap rounded-2xl p-1">
                    <button
                      onClick={() => setActiveTab("audit")}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                        activeTab === "audit"
                          ? "bg-amber-400/25 text-amber-200"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      <History className="h-3.5 w-3.5" />
                      Audit Trail ({data?.auditLogs.length ?? 0})
                    </button>
                    <button
                      onClick={() => setActiveTab("sessions")}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                        activeTab === "sessions"
                          ? "bg-emerald-500/25 text-emerald-200"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      <ReceiptText className="h-3.5 w-3.5" />
                      Sessions ({data?.sessions.length ?? 0})
                    </button>
                    <button
                      onClick={() => setActiveTab("contacts")}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                        activeTab === "contacts"
                          ? "bg-sky-500/25 text-sky-200"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Contacts ({data?.contacts.length ?? 0})
                    </button>
                    <button
                      onClick={() => setActiveTab("shifts")}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                        activeTab === "shifts"
                          ? "bg-emerald-500/25 text-emerald-200"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Shifts ({data?.shifts?.handovers.length ?? 0})
                    </button>
                  </div>

                  {activeTab === "contacts" && (data?.contacts.length ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const escapeCsv = (val: string) => {
                          const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
                          return `"${safe.replaceAll('"', '""')}"`;
                        };
                        const rows = [
                          ["Name", "Mobile", "Visits", "Total Spent (INR)", "Last Visit"],
                          ...(data?.contacts ?? []).map((c) => [
                            c.name,
                            c.phone ?? "",
                            String(c.visits),
                            c.totalSpent.toFixed(2),
                            new Date(c.lastVisitAt).toISOString(),
                          ]),
                        ];
                        const csv = rows
                          .map((r) => r.map(escapeCsv).join(","))
                          .join("\n");
                        const blob = new Blob([csv], {
                          type: "text/csv;charset=utf-8;",
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `framely-player-contacts-${range}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="liquid-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/20"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                  )}

                  {activeTab === "sessions" && (
                    <div className="liquid-pill inline-flex rounded-xl p-1 text-[11px]">
                      {(["all", "paid", "cancelled"] as const).map((f) => (
                        <button
                          key={f}
                          onClick={() => setSessionFilter(f)}
                          className={`rounded-lg px-2.5 py-1 font-semibold capitalize ${
                            sessionFilter === f
                              ? "bg-white/15 text-white"
                              : "text-zinc-400"
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {activeTab === "audit" ? (
                  <div className="space-y-2.5">
                    {(data?.auditLogs.length ?? 0) === 0 && (
                      <p className="py-6 text-center text-xs text-zinc-400">
                        No audit events recorded in this period yet.
                      </p>
                    )}
                    {data?.auditLogs.map((log) => {
                      const isCancel = log.action === "session_cancelled";
                      const isPay = log.action.startsWith("session_paid");

                      return (
                        <div
                          key={log.id}
                          className={`liquid-glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 ${
                            isCancel ? "border-rose-400/35 bg-rose-500/10" : ""
                          }`}
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                  isCancel
                                    ? "bg-rose-500/25 text-rose-200"
                                    : isPay
                                    ? "bg-emerald-500/20 text-emerald-200"
                                    : "bg-white/10 text-zinc-300"
                                }`}
                              >
                                {log.action.replaceAll("_", " ")}
                              </span>
                              {log.table_label && (
                                <span className="text-xs font-semibold text-white">
                                  {log.table_label}
                                </span>
                              )}
                            </div>
                            {log.reason && (
                              <p className="text-xs text-zinc-300">{log.reason}</p>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-zinc-400">
                            {formatDateTime(log.created_at)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : activeTab === "sessions" ? (
                  <div className="space-y-2.5">
                    {visibleSessions.length === 0 && (
                      <p className="py-6 text-center text-xs text-zinc-400">
                        No sessions match this filter.
                      </p>
                    )}
                    {visibleSessions.map((s) => (
                      <div
                        key={s.id}
                        className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">
                              {s.table_label}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                s.status === "paid"
                                  ? "bg-emerald-500/20 text-emerald-200"
                                  : s.status === "cancelled"
                                  ? "bg-rose-500/20 text-rose-200"
                                  : "bg-amber-500/20 text-amber-200"
                              }`}
                            >
                              {s.status}
                            </span>
                            {s.payment_method && (
                              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-sky-300">
                                {s.payment_method}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-zinc-400">
                            {formatDateTime(s.started_at)} ·{" "}
                            {s.stopped_at ? (
                              <>
                                Duration:{" "}
                                {formatDuration(
                                  s.started_at,
                                  s.stopped_at,
                                  undefined,
                                  s.total_paused_sec ?? 0
                                )}
                              </>
                            ) : (
                              <span className="font-mono font-semibold text-emerald-300">
                                {s.is_paused ? "Paused " : "Running "}
                                {formatElapsedHMS(
                                  s.started_at,
                                  nowMs ? nowMs + offsetMs : 0,
                                  null,
                                  s.total_paused_sec ?? 0
                                )}
                              </span>
                            )}
                            {s.player_name && (
                              <span>
                                {" "}
                                · {s.player_name}
                                {s.player_phone ? ` (${s.player_phone})` : ""}
                              </span>
                            )}
                          </p>
                        </div>

                        <span className="font-mono text-base font-bold text-white tabular-nums">
                          ₹{Number(s.amount_due ?? 0).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : activeTab === "contacts" ? (
                  <div className="space-y-4">
                    {/* WhatsApp Retention Broadcast Composer */}
                    <div className="liquid-glass-subtle space-y-3 rounded-2xl border-emerald-400/25 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                            WhatsApp Retention Broadcast
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            Personalize a message with {"{name}"} and {"{club}"} and send in one tap per player ({sentKeys.length}/{contactsWithPhone.length} sent).
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {[
                          {
                            label: "Happy Hour Offer",
                            msg: "Hey {name}! Happy Hours at {club} today — enjoy 20% off table time before 6 PM!",
                          },
                          {
                            label: "Fresh Baize / Maintenance",
                            msg: "Hi {name}, our championship tables at {club} were just re-felted & levelled! Come break a frame tonight.",
                          },
                          {
                            label: "Weekend Tournament",
                            msg: "Hey {name}! {club} is hosting a weekend snooker knockout. Reply to book your slot!",
                          },
                        ].map((tpl) => (
                          <button
                            key={tpl.label}
                            type="button"
                            onClick={() => setBroadcastMessage(tpl.msg)}
                            className="liquid-pill rounded-lg px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/15"
                          >
                            {tpl.label}
                          </button>
                        ))}
                      </div>

                      <textarea
                        rows={2}
                        value={broadcastMessage}
                        onChange={(e) => setBroadcastMessage(e.target.value)}
                        className="liquid-glass-subtle w-full resize-none rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-emerald-400/60"
                      />
                    </div>

                    {(data?.contacts.length ?? 0) === 0 && (
                      <p className="py-6 text-center text-xs text-zinc-400">
                        No player check-ins recorded in this period yet.
                      </p>
                    )}

                    <div className="space-y-2.5">
                      {data?.contacts.map((c) => {
                        const digits = toWhatsAppDigits(c.phone);
                        const personalized = broadcastMessage
                          .replaceAll("{name}", c.name)
                          .replaceAll("{club}", data?.clubName || "our club");
                        const waHref = digits
                          ? `https://wa.me/${digits}?text=${encodeURIComponent(
                              personalized
                            )}`
                          : null;
                        const wasSent = sentKeys.includes(c.key);

                        return (
                          <div
                            key={c.key}
                            className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-white">
                                  {c.name}
                                </span>
                                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                                  {c.visits} {c.visits === 1 ? "visit" : "visits"}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
                                {c.phone ? (
                                  <a
                                    href={`tel:${c.phone}`}
                                    className="inline-flex items-center gap-1 font-mono text-sky-300 hover:underline"
                                  >
                                    <Phone className="h-3 w-3" />
                                    {c.phone}
                                  </a>
                                ) : (
                                  <span>No mobile provided</span>
                                )}
                                <span>Last visit: {formatDateTime(c.lastVisitAt)}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5">
                              <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                                ₹{c.totalSpent.toFixed(2)}
                              </span>
                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() =>
                                    setSentKeys((prev) =>
                                      prev.includes(c.key) ? prev : [...prev, c.key]
                                    )
                                  }
                                  className={`liquid-pill inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                                    wasSent
                                      ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                                      : "text-emerald-300 hover:bg-emerald-500/15"
                                  }`}
                                >
                                  {wasSent ? (
                                    <>
                                      <Check className="h-3 w-3" />
                                      Sent
                                    </>
                                  ) : (
                                    <>
                                      <Send className="h-3 w-3" />
                                      WhatsApp
                                    </>
                                  )}
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {data?.shifts?.currentShift && (
                      <div className="liquid-glass-subtle rounded-2xl border-emerald-400/30 p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                            Current Open Shift Drawer
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            Started {formatDateTime(data.shifts.currentShift.shiftStartedAt)}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-3 pt-1">
                          <div>
                            <p className="text-[10px] uppercase text-zinc-400">
                              Expected Cash
                            </p>
                            <p className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                              ₹{data.shifts.currentShift.expectedCash.toFixed(2)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase text-zinc-400">
                              UPI Settled
                            </p>
                            <p className="font-mono text-lg font-bold text-sky-300 tabular-nums">
                              ₹{data.shifts.currentShift.upiTotal.toFixed(2)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase text-zinc-400">
                              Cancelled
                            </p>
                            <p className="font-mono text-lg font-bold text-rose-300 tabular-nums">
                              {data.shifts.currentShift.cancelledCount}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {(data?.shifts?.handovers.length ?? 0) === 0 ? (
                      <p className="py-6 text-center text-xs text-zinc-400">
                        No shift handovers submitted yet. Staff can submit one from the Staff Console.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {data?.shifts?.handovers.map((h) => {
                          const isSkipped =
                            h.variance == null || h.countedCash == null;
                          const varianceVal = h.variance ?? 0;
                          const isMatch = !isSkipped && Math.abs(varianceVal) < 1;
                          return (
                            <div
                              key={h.id}
                              className={`liquid-glass-subtle rounded-2xl p-4 space-y-2 ${
                                !isSkipped && !isMatch
                                  ? "border-rose-400/35 bg-rose-500/10"
                                  : ""
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-white">
                                    {h.staffName}
                                  </span>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                      isSkipped
                                        ? "bg-zinc-500/25 text-zinc-200"
                                        : isMatch
                                        ? "bg-emerald-500/20 text-emerald-200"
                                        : varianceVal < 0
                                        ? "bg-rose-500/25 text-rose-200"
                                        : "bg-amber-500/20 text-amber-200"
                                    }`}
                                  >
                                    {isSkipped
                                      ? "Drawer Count Skipped"
                                      : isMatch
                                      ? "Cash Matched"
                                      : varianceVal < 0
                                      ? `Shortage -₹${Math.abs(varianceVal).toFixed(2)}`
                                      : `Excess +₹${varianceVal.toFixed(2)}`}
                                  </span>
                                </div>
                                <span className="font-mono text-[11px] text-zinc-400">
                                  {formatDateTime(h.shiftStartedAt)} →{" "}
                                  {formatDateTime(h.shiftEndedAt)}
                                </span>
                              </div>

                              <div className="flex flex-wrap gap-4 text-xs text-zinc-300 tabular-nums">
                                <span>Expected Cash: ₹{h.expectedCash.toFixed(2)}</span>
                                {h.countedCash == null ? (
                                  <span className="text-zinc-400">
                                    Counted: Skipped
                                  </span>
                                ) : (
                                  <span className="font-semibold text-white">
                                    Counted: ₹{h.countedCash.toFixed(2)}
                                  </span>
                                )}
                                <span className="text-sky-300">
                                  UPI: ₹{h.upiTotal.toFixed(2)}
                                </span>
                                <span className="text-zinc-400">
                                  Cancelled: {h.cancelledCount}
                                </span>
                              </div>

                              {h.notes && (
                                <p className="text-xs italic text-zinc-300">
                                  Note: {h.notes}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* Modal Window 2: Tables, Revenue Breakdown & Complete Player Details */}
        {tablesModalOpen && (
          <div
            className="animate-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-md sm:items-center sm:p-4"
            onClick={() => setTablesModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-sheet-up luxury-vault max-h-[90vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-[2rem] border-emerald-400/35 p-5 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-300">
                    {data?.clubName || "Club"} · Floor & Players
                  </p>
                  <h2 className="font-luxury text-2xl font-semibold text-white">
                    Tables, Revenue Breakdown & Players
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Table
                  </button>
                  <button
                    type="button"
                    onClick={() => setTablesModalOpen(false)}
                    className="liquid-pill rounded-full p-2 text-zinc-300 hover:text-white"
                    aria-label="Close Tables window"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {selectedTableFilter && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
                  <span>Showing focused table view</span>
                  <button
                    type="button"
                    onClick={() => setSelectedTableFilter(null)}
                    className="font-semibold underline hover:text-white"
                  >
                    Show All Tables
                  </button>
                </div>
              )}

              {(data?.tableBreakdown.length ?? 0) === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-400">
                  No tables yet. Click Add Table above to create one.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {data?.tableBreakdown
                    .filter(
                      (tbl) =>
                        !selectedTableFilter || tbl.tableId === selectedTableFilter
                    )
                    .map((tbl, idx) => {
                      const active = tbl.activeSession;
                      const syncedNow = nowMs ? nowMs + offsetMs : 0;
                      const endMs = active
                        ? active.stopped_at
                          ? new Date(active.stopped_at).getTime()
                          : syncedNow
                        : 0;
                      const rawElapsedSec =
                        active && endMs > 0
                          ? Math.max(
                              0,
                              Math.floor(
                                (endMs -
                                  new Date(active.started_at).getTime()) /
                                  1000
                              )
                            )
                          : 0;
                      const activeElapsedSec = Math.max(
                        0,
                        rawElapsedSec - (active?.total_paused_sec ?? 0)
                      );
                      const liveEst = active
                        ? active.amount_due != null
                          ? Number(active.amount_due)
                          : calculateHourlyBill(
                              activeElapsedSec,
                              Number(tbl.rate_per_min),
                              {
                                rules: tbl.pricing,
                                playerCount: active.player_count ?? 2,
                                startedAt: active.started_at,
                              }
                            ).amountDue
                        : 0;

                      const tableSessions = (data?.sessions ?? [])
                        .filter((s) => s.table_id === tbl.tableId)
                        .slice(0, 5);

                      return (
                        <article
                          key={tbl.tableId}
                          style={{ animationDelay: `${idx * 45}ms` }}
                          className={`animate-card-stagger liquid-glass-subtle rounded-2xl p-4 space-y-3 ${
                            active?.is_paused
                              ? "border-sky-400/40 bg-sky-500/[0.06]"
                              : active
                              ? "border-emerald-400/35 bg-emerald-500/[0.06]"
                              : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-bold text-white">
                                {tbl.label}
                              </h3>
                              <p className="text-[11px] text-zinc-400">
                                ₹{Number(tbl.rate_per_min).toFixed(0)}/hr
                                {tbl.pricing?.minMinutes
                                  ? ` · Min ${tbl.pricing.minMinutes}m`
                                  : ""}
                                {tbl.pricing?.peakRate
                                  ? ` · Peak ₹${tbl.pricing.peakRate}/hr`
                                  : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="text-right">
                                <span className="block font-mono text-base font-bold text-emerald-300 tabular-nums">
                                  ₹{tbl.totalRevenue.toFixed(2)}
                                </span>
                                <span className="text-[10px] text-zinc-400">
                                  {tbl.paidCount} paid · {tbl.cancelledCount} cancel
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => openEditModal(tbl)}
                                title="Edit or Remove Table"
                                className="liquid-pill rounded-lg p-1.5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-[11px] tabular-nums">
                            <span className="text-emerald-300">
                              Cash: ₹{tbl.cashTotal.toFixed(2)}
                            </span>
                            <span className="text-sky-300">
                              UPI: ₹{tbl.upiTotal.toFixed(2)}
                            </span>
                          </div>

                          {active ? (
                            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span
                                  className={`inline-flex items-center gap-1.5 font-semibold ${
                                    active.is_paused
                                      ? "text-sky-300"
                                      : "text-emerald-300"
                                  }`}
                                >
                                  <span className="relative flex h-2 w-2">
                                    {!active.is_paused && (
                                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                                    )}
                                    <span
                                      className={`relative inline-flex h-2 w-2 rounded-full ${
                                        active.is_paused
                                          ? "bg-sky-400"
                                          : "bg-emerald-400"
                                      }`}
                                    />
                                  </span>
                                  {active.is_paused
                                    ? `Paused (${active.pause_reason || "Break"})`
                                    : active.stopped_at
                                    ? "Stopped · Awaiting Payment"
                                    : active.status === "stop_requested"
                                    ? "Stop Requested"
                                    : "Live Frame in Play"}
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono font-bold text-white tabular-nums">
                                  <Clock className="h-3 w-3 text-emerald-400" />
                                  {formatElapsedHMS(
                                    active.started_at,
                                    syncedNow,
                                    active.stopped_at,
                                    active.total_paused_sec ?? 0
                                  )}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-200">
                                <span>
                                  Player:{" "}
                                  <strong>{active.player_name || "Walk-in"}</strong>
                                  {active.player_count
                                    ? ` (${active.player_count}P)`
                                    : ""}
                                  {active.player_phone ? (
                                    <>
                                      {" · "}
                                      <a
                                        href={`tel:${active.player_phone}`}
                                        className="font-mono text-sky-300 underline"
                                      >
                                        {active.player_phone}
                                      </a>
                                    </>
                                  ) : (
                                    " · No mobile"
                                  )}
                                </span>
                                <span className="font-mono font-bold text-emerald-200 tabular-nums">
                                  Est. ₹{liveEst.toFixed(2)}
                                </span>
                              </div>
                              <p className="text-[10px] text-zinc-400">
                                Started {formatDateTime(active.started_at)}
                              </p>
                            </div>
                          ) : (
                            <p className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-[11px] text-zinc-400">
                              Table currently idle & ready for next frame.
                            </p>
                          )}

                          {tableSessions.length > 0 && (
                            <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                                Player Activity ({tableSessions.length} recent)
                              </p>
                              <div className="space-y-1">
                                {tableSessions.map((s) => (
                                  <div
                                    key={s.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/25 px-2.5 py-1.5 text-[11px]"
                                  >
                                    <div className="min-w-0 truncate text-zinc-200">
                                      <span className="font-semibold text-white">
                                        {s.player_name || "Walk-in"}
                                      </span>
                                      {s.player_phone && (
                                        <span className="ml-1.5 font-mono text-[10px] text-sky-300">
                                          {s.player_phone}
                                        </span>
                                      )}
                                      <span className="ml-1.5 text-[10px] text-zinc-400">
                                        ·{" "}
                                        {s.stopped_at
                                          ? formatDuration(
                                              s.started_at,
                                              s.stopped_at,
                                              undefined,
                                              s.total_paused_sec ?? 0
                                            )
                                          : "Open"}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 tabular-nums">
                                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-zinc-300">
                                        {s.payment_method || s.status}
                                      </span>
                                      <span className="font-mono font-semibold text-emerald-300">
                                        ₹{Number(s.amount_due ?? 0).toFixed(0)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Owner-Only Add / Edit / Remove Table Modal */}
      {tableModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveTable}
            className="liquid-glass w-full max-w-sm space-y-4 rounded-[2rem] p-6 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">
                {editingTable ? "Edit or Remove Table" : "Add New Table"}
              </h2>
              <button
                type="button"
                onClick={() => setTableModalOpen(false)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">Table Name</span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={formLabel}
                  onChange={(e) => setFormLabel(e.target.value)}
                  placeholder="Table 3 — Snooker Pro"
                  className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">Rate per Hour (₹)</span>
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={formRate}
                  onChange={(e) => setFormRate(e.target.value)}
                  className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60"
                />
              </label>
            </div>

            {modalError && (
              <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {modalError}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              {editingTable && (
                <button
                  type="button"
                  disabled={savingTable}
                  onClick={handleDeleteTable}
                  className="inline-flex items-center justify-center rounded-xl border border-rose-400/30 bg-rose-500/15 p-2.5 text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-50"
                  title="Remove Table"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                disabled={savingTable}
                className="glass-shimmer flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-300/40 bg-gradient-to-r from-emerald-500 to-teal-400 py-2.5 text-sm font-bold text-emerald-950 disabled:opacity-50"
              >
                {savingTable && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingTable ? "Save Changes" : "Create Table"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Owner Flexible Pricing Rules Modal */}
      {pricingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSavePricing}
            className="liquid-glass max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-[2rem] p-6 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                  Dynamic Club Tariff
                </p>
                <h2 className="text-lg font-bold">Flexible Pricing Rules</h2>
              </div>
              <button
                type="button"
                onClick={() => setPricingModalOpen(false)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Apply To</span>
              <select
                value={pricingTargetTableId}
                onChange={(e) => setPricingTargetTableId(e.target.value)}
                className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none [color-scheme:dark]"
              >
                <option value="">All Club Tables (Default)</option>
                {data?.tableBreakdown.map((t) => (
                  <option key={t.tableId} value={t.tableId}>
                    {t.label} Only
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">Minimum Bill (mins)</span>
                <input
                  type="number"
                  min="0"
                  max="180"
                  value={minMinutesInput}
                  onChange={(e) => setMinMinutesInput(e.target.value)}
                  className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-sm text-white outline-none"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">Extra Player (₹/hr &gt;2P)</span>
                <input
                  type="number"
                  min="0"
                  step="5"
                  value={extraPlayerInput}
                  onChange={(e) => setExtraPlayerInput(e.target.value)}
                  className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-sm text-white outline-none"
                />
              </label>
            </div>

            <div className="liquid-glass-subtle space-y-3 rounded-2xl p-3.5">
              <p className="text-xs font-semibold text-amber-200">
                Peak Hours Override (Optional)
              </p>
              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">
                  Peak Hourly Rate (₹/hr — leave blank to disable)
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={peakRateInput}
                  onChange={(e) => setPeakRateInput(e.target.value)}
                  placeholder="e.g. 180"
                  className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-sm text-white outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-400">Peak Start (0–23h)</span>
                  <input
                    type="number"
                    min="0"
                    max="23"
                    value={peakStartInput}
                    onChange={(e) => setPeakStartInput(e.target.value)}
                    className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-sm text-white outline-none"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="text-zinc-400">Peak End (0–23h)</span>
                  <input
                    type="number"
                    min="0"
                    max="23"
                    value={peakEndInput}
                    onChange={(e) => setPeakEndInput(e.target.value)}
                    className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-sm text-white outline-none"
                  />
                </label>
              </div>
            </div>

            {pricingError && (
              <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {pricingError}
              </p>
            )}

            <button
              type="submit"
              disabled={pricingSaving}
              className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/40 bg-gradient-to-r from-emerald-500 to-teal-400 py-2.5 text-sm font-bold text-emerald-950 disabled:opacity-50"
            >
              {pricingSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Pricing Rules
            </button>
          </form>
        </div>
      )}

      {/* Owner Subscription & Club PINs Modal */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="liquid-glass max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-[2rem] border-amber-400/30 p-6 animate-fade-up">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                  Framely SaaS Subscription
                </p>
                <h2 className="text-lg font-bold">Club Plan & PIN Security</h2>
              </div>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {sub && (
              <div className="liquid-glass-subtle space-y-2 rounded-2xl p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Current Status</span>
                  <span className="font-bold uppercase text-amber-300">
                    {sub.planStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Trial / Billing Window</span>
                  <span className="font-mono text-zinc-200">
                    {formatDateTime(sub.trialEndsAt)} ({sub.daysLeft} days left)
                  </span>
                </div>
                <p className="pt-1 text-[11px] text-zinc-400">
                  Plan activation and extensions are managed by Framely Admin.
                </p>
              </div>
            )}

            <div className="liquid-glass-subtle space-y-3 rounded-2xl p-4">
              <p className="text-xs font-semibold text-zinc-200">
                Update Club 4-Digit PINs & Password (Optional)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newWorkerPin}
                  onChange={(e) =>
                    setNewWorkerPin(
                      e.target.value.replace(/\D/g, "").slice(0, 4)
                    )
                  }
                  placeholder="New Staff PIN"
                  className="liquid-glass-subtle rounded-xl px-3 py-2 text-center font-mono text-sm text-white outline-none"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newOwnerPin}
                  onChange={(e) =>
                    setNewOwnerPin(
                      e.target.value.replace(/\D/g, "").slice(0, 4)
                    )
                  }
                  placeholder="New Owner PIN"
                  className="liquid-glass-subtle rounded-xl px-3 py-2 text-center font-mono text-sm text-white outline-none"
                />
              </div>
              <input
                type="password"
                minLength={6}
                value={newOwnerPassword}
                onChange={(e) => setNewOwnerPassword(e.target.value)}
                placeholder="New Owner Login Password (min 6 chars)"
                className="liquid-glass-subtle w-full rounded-xl px-3 py-2 text-xs text-white outline-none"
              />
              <button
                type="button"
                disabled={
                  planSaving ||
                  (!newWorkerPin && !newOwnerPin && newOwnerPassword.length < 6)
                }
                onClick={() =>
                  void handleUpdatePlanOrPins({
                    ...(newWorkerPin.length === 4
                      ? { workerPin: newWorkerPin }
                      : {}),
                    ...(newOwnerPin.length === 4
                      ? { ownerPin: newOwnerPin }
                      : {}),
                    ...(newOwnerPassword.length >= 6
                      ? { ownerPassword: newOwnerPassword }
                      : {}),
                  })
                }
                className="w-full rounded-xl border border-amber-300/35 bg-amber-500/20 py-2 text-xs font-bold text-amber-200 disabled:opacity-40"
              >
                Save Security Settings
              </button>
            </div>

            {planNotice && (
              <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                {planNotice}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Owner Profile, Support & Feedback / Issue Report Modal */}
      {profileModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setProfileModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-[2rem] border-amber-400/30 p-6 animate-fade-up"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-300/35 bg-amber-500/20 text-amber-200">
                  <UserCircle className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                    {data?.club?.name || data?.clubName}
                  </p>
                  <h2 className="text-lg font-bold">Owner Profile & Support</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-black/30 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setProfileTab("profile")}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
                  profileTab === "profile"
                    ? "bg-amber-400 text-zinc-950 shadow"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <UserCircle className="h-3.5 w-3.5" />
                My Profile
              </button>
              <button
                type="button"
                onClick={() => setProfileTab("support")}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
                  profileTab === "support"
                    ? "bg-emerald-400 text-emerald-950 shadow"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <LifeBuoy className="h-3.5 w-3.5" />
                Support
              </button>
              <button
                type="button"
                onClick={() => setProfileTab("report")}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
                  profileTab === "report"
                    ? "bg-sky-400 text-slate-950 shadow"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <Bug className="h-3.5 w-3.5" />
                Feedback / Issue
              </button>
            </div>

            {profileTab === "profile" && (
              <div className="space-y-4">
                <div className="liquid-glass-subtle grid grid-cols-2 gap-3 rounded-2xl p-4 text-xs">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                      Club Name
                    </p>
                    <p className="mt-0.5 font-semibold text-white">
                      {data?.club?.name || data?.clubName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                      Club Slug
                    </p>
                    <p className="mt-0.5 font-mono text-emerald-300">
                      {data?.club?.slug || clubKey || "default"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                      UPI ID
                    </p>
                    <p className="mt-0.5 font-mono text-zinc-200">
                      {data?.club?.upi_id || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                      Plan Status
                    </p>
                    <p className="mt-0.5 font-bold uppercase text-amber-300">
                      {sub?.planStatus || "trial"}
                      {sub?.planStatus === "trial" ? ` (${sub.daysLeft}d left)` : ""}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                      Login Password
                    </p>
                    <p className="mt-0.5 text-zinc-200">
                      {data?.ownerProfile?.hasPassword ? "Set ✓" : "Not set yet"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                      Member Since
                    </p>
                    <p className="mt-0.5 text-zinc-200">
                      {data?.ownerProfile?.createdAt
                        ? formatDateTime(data.ownerProfile.createdAt)
                        : "—"}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveOwnerProfile} className="space-y-3 text-xs">
                  <p className="font-semibold text-zinc-200">
                    Your Contact Details
                  </p>
                  <label className="block space-y-1">
                    <span className="text-zinc-400">Owner Full Name</span>
                    <input
                      type="text"
                      minLength={2}
                      maxLength={60}
                      value={profileNameInput}
                      onChange={(e) => setProfileNameInput(e.target.value)}
                      placeholder="Your name"
                      className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-amber-400/60"
                    />
                  </label>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-zinc-400">Email</span>
                      <input
                        type="email"
                        value={profileEmailInput}
                        onChange={(e) => setProfileEmailInput(e.target.value)}
                        placeholder="owner@club.com"
                        className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-amber-400/60"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-zinc-400">Mobile Number</span>
                      <input
                        type="tel"
                        value={profilePhoneInput}
                        onChange={(e) => setProfilePhoneInput(e.target.value)}
                        placeholder="9876543210"
                        className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-amber-400/60"
                      />
                    </label>
                  </div>

                  {profileError && (
                    <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                      {profileError}
                    </p>
                  )}
                  {profileNotice && (
                    <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                      {profileNotice}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="flex-1 rounded-xl border border-amber-300/40 bg-amber-500/20 py-2.5 font-bold text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
                    >
                      {profileSaving ? "Saving…" : "Save Profile Details"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileModalOpen(false);
                        setPlanNotice("");
                        setPlanModalOpen(true);
                      }}
                      className="liquid-pill rounded-xl px-4 py-2.5 font-semibold text-zinc-200 hover:bg-white/10"
                    >
                      Change PIN / Password →
                    </button>
                  </div>
                </form>
              </div>
            )}

            {profileTab === "support" && (
              <div className="space-y-4 text-xs">
                <div className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
                  <p className="font-semibold text-white">
                    Contact Framely Support
                  </p>
                  <p className="text-zinc-300 leading-relaxed">
                    Need help activating your subscription, resetting staff access, or troubleshooting a table? Reach out directly:
                  </p>

                  {data?.supportContact?.whatsapp || data?.supportContact?.email ? (
                    <div className="flex flex-wrap gap-2.5 pt-1">
                      {data.supportContact.whatsapp && (
                        <a
                          href={`https://wa.me/${toWhatsAppDigits(
                            data.supportContact.whatsapp
                          )}?text=${encodeURIComponent(
                            `Hi Framely Support! Club: ${
                              data?.club?.name || data?.clubName
                            } (${data?.club?.slug || "default"}).`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-3 font-bold text-emerald-200 hover:bg-emerald-500/30"
                        >
                          <MessageSquare className="h-4 w-4" />
                          WhatsApp Support
                        </a>
                      )}
                      {data.supportContact.email && (
                        <a
                          href={`mailto:${data.supportContact.email}?subject=${encodeURIComponent(
                            `Framely Support - ${data?.club?.name || data?.clubName}`
                          )}`}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-3 font-bold text-sky-200 hover:bg-sky-500/30"
                        >
                          <Mail className="h-4 w-4" />
                          {data.supportContact.email}
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-amber-100">
                      Support phone & email are being configured. You can send an issue report or feedback directly to the Framely team right now using the button below.
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setProfileTab("report")}
                  className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-xl border border-sky-300/40 bg-gradient-to-r from-sky-400 to-cyan-300 py-3 font-bold text-slate-950"
                >
                  <Bug className="h-4 w-4" />
                  Send Feedback or Report an Issue Directly →
                </button>
              </div>
            )}

            {profileTab === "report" && (
              <div className="space-y-4 text-xs">
                <form onSubmit={handleSubmitSupportTicket} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTicketType("issue")}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-semibold transition ${
                        ticketType === "issue"
                          ? "border-rose-400/50 bg-rose-500/20 text-rose-100"
                          : "liquid-pill text-zinc-300"
                      }`}
                    >
                      <Bug className="h-3.5 w-3.5" />
                      Report an Issue
                    </button>
                    <button
                      type="button"
                      onClick={() => setTicketType("feedback")}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-semibold transition ${
                        ticketType === "feedback"
                          ? "border-sky-400/50 bg-sky-500/20 text-sky-100"
                          : "liquid-pill text-zinc-300"
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Share Feedback
                    </button>
                  </div>

                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder={
                      ticketType === "issue"
                        ? "Short summary of the bug / issue"
                        : "What would you like to see improved?"
                    }
                    className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400/60"
                  />

                  <textarea
                    rows={3}
                    required
                    minLength={5}
                    maxLength={1500}
                    value={ticketMessage}
                    onChange={(e) => setTicketMessage(e.target.value)}
                    placeholder="Describe what happened or share your suggestion…"
                    className="liquid-glass-subtle w-full resize-none rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-sky-400/60"
                  />

                  {ticketError && (
                    <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                      {ticketError}
                    </p>
                  )}
                  {ticketNotice && (
                    <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                      {ticketNotice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={ticketSaving}
                    className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-xl border border-sky-300/40 bg-gradient-to-r from-sky-400 to-cyan-300 py-3 font-bold text-slate-950 disabled:opacity-50"
                  >
                    {ticketSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {ticketType === "issue" ? "Submit Issue Report" : "Send Feedback"}
                  </button>
                </form>

                {(data?.supportTickets?.length ?? 0) > 0 && (
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Your Submitted Reports ({data?.supportTickets?.length})
                    </p>
                    <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                      {data?.supportTickets?.map((t) => (
                        <div
                          key={t.id}
                          className="liquid-glass-subtle rounded-xl p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-white">
                              [{t.type === "issue" ? "Issue" : "Feedback"}]{" "}
                              {t.subject}
                            </span>
                            <span className="text-[10px] text-zinc-400">
                              {formatDateTime(t.createdAt)}
                            </span>
                          </div>
                          <p className="text-zinc-300">{t.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Owner UPI & Fixed-Amount Payment QR Settings Modal */}
      {upiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveUpi}
            className="liquid-glass max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-[2rem] border-amber-400/30 p-6 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                  Fixed-Amount Checkout
                </p>
                <h2 className="text-lg font-bold">Owner UPI & Payment QR</h2>
              </div>
              <button
                type="button"
                onClick={() => setUpiModalOpen(false)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-zinc-300">
              Your UPI ID generates an amount-locked QR code for each player at checkout so only the exact bill amount can be paid—not less, not more.
            </p>

            <div className="liquid-glass-subtle space-y-2 rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-200">
                  Import from your existing QR (optional)
                </span>
                <label className="liquid-pill inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/15">
                  <Upload className="h-3 w-3" />
                  Upload QR
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleQrImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                value={upiPasteInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setUpiPasteInput(val);
                  const parsed = parseUpiUri(val);
                  if (parsed.upiId) {
                    setUpiIdInput(parsed.upiId);
                    if (parsed.payeeName) setUpiClubName(parsed.payeeName);
                    setUpiNotice(`Extracted UPI ID: ${parsed.upiId}`);
                    setUpiError("");
                  }
                }}
                placeholder="Or paste your upi://pay?pa=... link here"
                className="w-full rounded-xl bg-black/25 px-3 py-2 font-mono text-[11px] text-zinc-200 placeholder:text-zinc-500 outline-none"
              />
            </div>

            <div className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">Club / Payee Name</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={upiClubName}
                  onChange={(e) => setUpiClubName(e.target.value)}
                  placeholder="Royal Snooker Club"
                  className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400/60"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-zinc-400">Owner UPI ID</span>
                <input
                  type="text"
                  required
                  value={upiIdInput}
                  onChange={(e) => setUpiIdInput(e.target.value)}
                  placeholder="yourname@okaxis or 9876543210@ybl"
                  className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 font-mono text-sm text-white outline-none focus:border-amber-400/60"
                />
              </label>
            </div>

            {isValidUpiId(upiIdInput) && (
              <div className="liquid-glass-subtle flex items-center gap-3.5 rounded-2xl p-3">
                <div className="shrink-0 rounded-xl bg-white p-2">
                  <QRCodeSVG
                    value={buildLockedUpiLink({
                      upiId: upiIdInput,
                      payeeName: upiClubName || "Snooker Club",
                      amount: 140,
                      note: "Sample Exact Bill",
                    })}
                    size={76}
                  />
                </div>
                <div className="min-w-0 space-y-0.5 text-[11px]">
                  <p className="font-semibold text-emerald-300">
                    Live Locked-Amount QR Preview
                  </p>
                  <p className="truncate font-mono text-zinc-300">
                    {upiIdInput.trim()}
                  </p>
                  <p className="text-zinc-400">
                    Sample ₹140.00 fixed (`am` + `mam` locked)
                  </p>
                </div>
              </div>
            )}

            {upiNotice && (
              <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                {upiNotice}
              </p>
            )}
            {upiError && (
              <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {upiError}
              </p>
            )}

            <button
              type="submit"
              disabled={upiSaving}
              className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-gradient-to-r from-amber-400 to-orange-400 py-2.5 text-sm font-bold text-zinc-950 disabled:opacity-50"
            >
              {upiSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Payment QR & UPI ID
            </button>
          </form>
        </div>
      )}

      {/* Owner Rename Club Modal */}
      {clubNameModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveClubName}
            className="liquid-glass w-full max-w-sm space-y-4 rounded-[2rem] border-amber-400/30 p-6 animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                  Club Identity
                </p>
                <h2 className="text-lg font-bold">Change Club Name</h2>
              </div>
              <button
                type="button"
                onClick={() => setClubNameModalOpen(false)}
                className="liquid-pill rounded-full p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-zinc-400">Club Name</span>
              <input
                type="text"
                required
                maxLength={80}
                value={clubNameInput}
                onChange={(e) => setClubNameInput(e.target.value)}
                placeholder="Royal Cue Lounge"
                className="liquid-glass-subtle w-full rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400/60"
              />
            </label>

            {clubNameError && (
              <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
                {clubNameError}
              </p>
            )}

            <button
              type="submit"
              disabled={clubNameSaving}
              className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-gradient-to-r from-amber-400 to-orange-400 py-2.5 text-sm font-bold text-zinc-950 disabled:opacity-50"
            >
              {clubNameSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Club Name
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
