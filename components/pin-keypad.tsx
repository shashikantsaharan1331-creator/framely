"use client";

import { useEffect, useRef } from "react";
import { Delete } from "lucide-react";

type PinKeypadProps = {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (pin: string) => void;
  accent?: "emerald" | "amber";
  disabled?: boolean;
  label?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
};

export function PinKeypad({
  value,
  onChange,
  onComplete,
  accent = "emerald",
  disabled = false,
  label = "4-Digit PIN",
  inputRef,
}: PinKeypadProps) {
  const internalRef = useRef<HTMLInputElement>(null);
  const effectiveRef = inputRef ?? internalRef;
  const lastCompletedRef = useRef("");

  useEffect(() => {
    if (value.length < 4) {
      lastCompletedRef.current = "";
      return;
    }
    if (value.length === 4 && onComplete && lastCompletedRef.current !== value && !disabled) {
      lastCompletedRef.current = value;
      const t = setTimeout(() => {
        onComplete(value);
      }, 90);
      return () => clearTimeout(t);
    }
  }, [value, onComplete, disabled]);

  function handleDigit(d: string) {
    if (disabled || value.length >= 4) return;
    onChange(`${value}${d}`.slice(0, 4));
  }

  function handleBackspace() {
    if (disabled || value.length === 0) return;
    onChange(value.slice(0, -1));
  }

  function handleClear() {
    if (disabled || value.length === 0) return;
    onChange("");
  }

  const filledDotClass =
    accent === "amber"
      ? "border-amber-300 bg-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.65)] scale-110"
      : "border-emerald-300 bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.65)] scale-110";

  const keyHoverClass =
    accent === "amber"
      ? "hover:border-amber-300/45 hover:bg-amber-500/15 active:bg-amber-500/25"
      : "hover:border-emerald-300/45 hover:bg-emerald-500/15 active:bg-emerald-500/25";

  return (
    <div className="space-y-4">
      {/* Hidden input keeps hardware keyboard typing & password-manager one-time-code support without forcing mobile OS keyboard popup */}
      <input
        ref={effectiveRef}
        type="password"
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label={label}
        maxLength={4}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        className="sr-only"
      />

      {/* 4 Illuminated Dot Indicators (clicking focuses hidden input for hardware keyboard) */}
      <button
        type="button"
        onClick={() => effectiveRef.current?.focus()}
        aria-label="Tap to type PIN on keyboard"
        className="liquid-glass-subtle flex w-full items-center justify-center gap-4 rounded-2xl py-4 transition focus:outline-none"
      >
        {[0, 1, 2, 3].map((slot) => {
          const filled = slot < value.length;
          return (
            <span
              key={slot}
              className={`h-4 w-4 rounded-full border transition-all duration-200 ${
                filled
                  ? filledDotClass
                  : "border-white/25 bg-white/5"
              }`}
            />
          );
        })}
      </button>

      {/* Tactile 0-9 POS Keypad Grid */}
      <div className="grid grid-cols-3 gap-2.5">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={disabled}
            onClick={() => handleDigit(digit)}
            className={`liquid-pill flex h-13 items-center justify-center rounded-2xl font-pricing text-lg font-semibold text-white transition-all duration-150 active:scale-95 disabled:opacity-45 ${keyHoverClass}`}
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={handleClear}
          className="liquid-pill flex h-13 items-center justify-center rounded-2xl text-xs font-semibold uppercase tracking-wider text-zinc-400 transition hover:text-white active:scale-95 disabled:opacity-35"
        >
          Clear
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => handleDigit("0")}
          className={`liquid-pill flex h-13 items-center justify-center rounded-2xl font-pricing text-lg font-semibold text-white transition-all duration-150 active:scale-95 disabled:opacity-45 ${keyHoverClass}`}
        >
          0
        </button>

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={handleBackspace}
          aria-label="Backspace"
          className="liquid-pill flex h-13 items-center justify-center rounded-2xl text-zinc-300 transition hover:text-white active:scale-95 disabled:opacity-35"
        >
          <Delete className="h-4.5 w-4.5" />
        </button>
      </div>
    </div>
  );
}
