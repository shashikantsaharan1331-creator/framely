"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Printer,
  Copy,
  Check,
  ExternalLink,
  Unlock,
  Loader2,
  Globe,
} from "lucide-react";
import { fetchJson } from "@/lib/fetch-json";

type TableRow = {
  id: string;
  label: string;
  rate_per_min: number;
  status: string;
  clubs?: { name?: string; upi_id?: string } | null;
};

export function PrintableQrView({ clubKey }: { clubKey?: string }) {
  const storageKey = `framely_staff_pin_${clubKey || "default"}`;
  const [pinInput, setPinInput] = useState("");
  const pinInputRef = useRef<HTMLInputElement>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [authError, setAuthError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [tables, setTables] = useState<TableRow[]>([]);
  const [baseUrl, setBaseUrl] = useState("");
  const [lanOrigin, setLanOrigin] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [restoring, setRestoring] = useState(true);

  const loadTables = useCallback(
    async (activePin: string): Promise<boolean> => {
      try {
        const q = clubKey ? `?clubKey=${encodeURIComponent(clubKey)}` : "";
        const { ok, status, data } = await fetchJson<{
          tables?: TableRow[];
          lanOrigin?: string | null;
        }>(`/api/staff/overview${q}`, {
          headers: { "x-staff-pin": activePin },
          cache: "no-store",
        });

        if (status === 401 || status === 429) {
          if (status === 401) {
            sessionStorage.removeItem(storageKey);
            setPin(null);
            setPinInput("");
          }
          setAuthError(
            data.error ||
              (status === 429
                ? "Too many wrong PIN attempts. Please wait."
                : "Wrong PIN. Please try again.")
          );
          setTimeout(() => pinInputRef.current?.focus(), 0);
          return false;
        }

        if (!ok) {
          const msg = data.error || "Failed to load tables";
          setLoadError(msg);
          setAuthError(msg);
          return false;
        }

        setTables(data.tables ?? []);
        if (data.lanOrigin) {
          setLanOrigin(data.lanOrigin);
          if (
            window.location.hostname === "localhost" ||
            window.location.hostname === "127.0.0.1"
          ) {
            setBaseUrl(data.lanOrigin);
          }
        }
        setAuthError("");
        setLoadError("");
        return true;
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Failed to load tables";
        setLoadError(msg);
        setAuthError(msg);
        return false;
      }
    },
    [clubKey, storageKey]
  );

  useEffect(() => {
    let cancelled = false;
    const init = setTimeout(() => {
      setBaseUrl(window.location.origin);
      const saved = sessionStorage.getItem(storageKey);
      if (!saved) {
        setRestoring(false);
        return;
      }
      void loadTables(saved).then((verified) => {
        if (cancelled) return;
        if (verified) {
          setPin(saved);
        }
        setRestoring(false);
      });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(init);
    };
  }, [loadTables, storageKey]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned) return;
    setUnlocking(true);
    setAuthError("");
    const verified = await loadTables(cleaned);
    if (verified) {
      sessionStorage.setItem(storageKey, cleaned);
      setPin(cleaned);
    }
    setUnlocking(false);
  }

  async function copyUrl(tableId: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(tableId);
      setTimeout(
        () => setCopiedId((prev) => (prev === tableId ? null : prev)),
        1800
      );
    } catch {
      // Clipboard may be unavailable on non-HTTPS LAN origin
    }
  }

  const normalizedBase = baseUrl.trim().replace(/\/+$/, "");
  const backHref = clubKey ? `/c/${clubKey}/staff` : "/staff";

  if (restoring && !pin) {
    return (
      <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden p-6 text-white">
        <div className="liquid-glass flex items-center gap-3 rounded-2xl px-6 py-4 text-sm text-zinc-200 animate-fade-up">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
          <span>Loading QR Standees…</span>
        </div>
      </main>
    );
  }

  if (!pin) {
    return (
      <main className="snooker-baize-bg relative flex min-h-screen items-center justify-center overflow-hidden p-6 text-white">
        <form
          onSubmit={handleUnlock}
          className="liquid-glass w-full max-w-sm space-y-5 rounded-[2rem] p-7 animate-fade-up"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
              Printable QR Kit
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Enter Club PIN
            </h1>
          </div>

          <input
            ref={pinInputRef}
            type="password"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{4}"
            maxLength={4}
            value={pinInput}
            onChange={(e) =>
              setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))
            }
            placeholder="••••"
            className="liquid-glass-subtle w-full rounded-2xl px-4 py-3.5 text-center font-mono text-2xl tracking-[0.5em] text-white placeholder:text-zinc-600 outline-none focus:border-emerald-400/60"
          />

          {authError && (
            <p className="rounded-xl border border-red-400/30 bg-red-500/15 px-3 py-2 text-center text-xs text-red-200">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={unlocking}
            className="glass-shimmer flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-300/40 bg-gradient-to-r from-emerald-500 to-teal-400 py-3.5 font-bold text-emerald-950 transition active:scale-[0.98] disabled:opacity-50"
          >
            {unlocking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Unlock className="h-4 w-4" />
            )}
            Unlock QR Standees
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="snooker-baize-bg min-h-screen overflow-x-hidden px-4 py-6 text-white sm:px-6">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <header className="no-print liquid-glass w-full min-w-0 space-y-4 rounded-3xl p-4 sm:p-5 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href={backHref}
                className="liquid-pill inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Staff
              </Link>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300">
                  Multi-Table QR Setup
                </p>
                <h1 className="truncate text-lg font-bold tracking-tight sm:text-xl">
                  Printable Table QR Standees
                </h1>
              </div>
            </div>

            <button
              onClick={() => window.print()}
              className="glass-shimmer inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300/40 bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2.5 text-sm font-bold text-emerald-950 shadow-lg shadow-emerald-950/40 transition active:scale-[0.98] sm:w-auto"
            >
              <Printer className="h-4 w-4" />
              Print All QR Cards
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="liquid-glass-subtle flex w-full min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2 text-xs">
              <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="shrink-0 text-zinc-400">QR Base URL:</span>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="http://192.168.1.33:3000"
                className="min-w-0 w-full flex-1 bg-transparent font-mono text-xs text-white outline-none"
              />
            </label>
            {(baseUrl.includes("localhost") || baseUrl.includes("127.0.0.1")) && (
              <button
                type="button"
                onClick={() =>
                  setBaseUrl(lanOrigin || "http://192.168.1.33:3000")
                }
                className="liquid-pill rounded-xl px-3 py-2 text-xs font-medium text-amber-300 transition hover:bg-amber-500/15"
              >
                Use LAN ({lanOrigin || "192.168.1.33"})
              </button>
            )}
          </div>
        </header>

        {loadError && (
          <p className="no-print rounded-2xl border border-red-400/30 bg-red-500/15 px-4 py-3 text-sm text-red-200">
            {loadError}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-4">
          {tables.map((t) => {
            const tableUrl = `${normalizedBase}/t/${t.id}`;
            const clubName = t.clubs?.name || "Snooker Club";

            return (
              <article
                key={t.id}
                className="print-card liquid-glass mx-auto flex w-full min-w-0 max-w-sm flex-col items-center justify-between overflow-hidden rounded-[2rem] p-6 text-center sm:max-w-none"
              >
                <div className="w-full min-w-0 space-y-1">
                  <p className="truncate text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-400 print:text-emerald-700">
                    {clubName}
                  </p>
                  <h2 className="font-luxury text-2xl font-semibold tracking-tight">
                    {t.label}
                  </h2>
                  <p className="text-xs font-medium text-zinc-400 print:text-zinc-600">
                    ₹{Number(t.rate_per_min).toFixed(2)} / hr
                  </p>
                </div>

                <div className="my-5 flex items-center justify-center rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-lg print:shadow-none">
                  <QRCodeSVG value={tableUrl} size={184} level="M" />
                </div>

                <div className="w-full min-w-0 space-y-2.5">
                  <p className="text-xs font-semibold text-zinc-200 print:text-zinc-800">
                    Scan with Phone Camera to Start Timer & Pay
                  </p>
                  <p className="max-w-full truncate rounded-lg bg-black/25 px-2.5 py-1.5 font-mono text-[10px] text-zinc-400 print:bg-zinc-100 print:text-zinc-600">
                    {tableUrl}
                  </p>

                  <div className="no-print flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => copyUrl(t.id, tableUrl)}
                      className="liquid-pill flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
                    >
                      {copiedId === t.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Link
                        </>
                      )}
                    </button>
                    <Link
                      href={`/t/${t.id}`}
                      target="_blank"
                      className="liquid-pill flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/15"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {tables.length === 0 && !loadError && (
          <div className="liquid-glass-subtle rounded-3xl p-8 text-center text-sm text-zinc-400">
            No tables found yet. Add a table in the Owner Vault first.
          </div>
        )}
      </div>
    </main>
  );
}
