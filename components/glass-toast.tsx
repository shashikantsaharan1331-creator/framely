"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type GlassToastState = {
  tone: "success" | "error" | "info";
  message: string;
} | null;

export function GlassToast({
  toast,
  onDismiss,
}: {
  toast: GlassToastState;
  onDismiss?: () => void;
}) {
  if (!toast) return null;

  const toneStyle =
    toast.tone === "error"
      ? "border-rose-400/45 bg-rose-950/85 text-rose-100"
      : toast.tone === "info"
      ? "border-amber-400/45 bg-zinc-950/85 text-amber-100"
      : "border-emerald-400/45 bg-emerald-950/85 text-emerald-100";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
      <div
        role="status"
        className={`pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full border px-4 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur-xl animate-fade-up ${toneStyle}`}
      >
        {toast.tone === "error" ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
        ) : toast.tone === "info" ? (
          <Info className="h-4 w-4 shrink-0 text-amber-300" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
        )}
        <span>{toast.message}</span>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="ml-1 rounded-full p-0.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
