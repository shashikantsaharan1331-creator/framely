export type PricingRules = {
  minMinutes: number; // e.g., 0, 15, 30
  peakRate: number | null; // optional override ₹/hr during peak window
  peakStartHour: number; // 0-23 (e.g., 17 for 5 PM)
  peakEndHour: number; // 0-23 (e.g., 23 for 11 PM)
  extraPlayerRate: number; // ₹/hr per extra player beyond 2
};

export const DEFAULT_PRICING_RULES: PricingRules = {
  minMinutes: 0,
  peakRate: null,
  peakStartHour: 17,
  peakEndHour: 23,
  extraPlayerRate: 0,
};

export function isPeakHourAt(date: Date, startHour: number, endHour: number): boolean {
  const hr = date.getHours();
  if (startHour === endHour) return false;
  if (startHour < endHour) {
    return hr >= startHour && hr < endHour;
  }
  // Overnight window e.g. 21 -> 2
  return hr >= startHour || hr < endHour;
}

export function getEffectiveHourlyRate({
  baseRate,
  rules,
  playerCount = 2,
  atDate = new Date(),
}: {
  baseRate: number;
  rules?: Partial<PricingRules> | null;
  playerCount?: number;
  atDate?: Date;
}): {
  effectiveHourlyRate: number;
  isPeakActive: boolean;
  extraPlayers: number;
  extraChargePerHr: number;
} {
  const safeBase = Number.isFinite(baseRate) && baseRate > 0 ? baseRate : 0;
  const merged = { ...DEFAULT_PRICING_RULES, ...(rules ?? {}) };
  const isPeakActive =
    merged.peakRate != null &&
    merged.peakRate > 0 &&
    isPeakHourAt(atDate, merged.peakStartHour, merged.peakEndHour);
  const hourly = isPeakActive && merged.peakRate ? merged.peakRate : safeBase;
  const extraPlayers = Math.max(0, (playerCount || 2) - 2);
  const extraChargePerHr =
    merged.extraPlayerRate > 0 ? extraPlayers * merged.extraPlayerRate : 0;

  return {
    effectiveHourlyRate: Number((hourly + extraChargePerHr).toFixed(2)),
    isPeakActive,
    extraPlayers,
    extraChargePerHr,
  };
}

export function calculateHourlyBill(
  elapsedSec: number,
  hourlyRate: number,
  options?: {
    rules?: Partial<PricingRules> | null;
    playerCount?: number;
    startedAt?: string;
  }
): {
  billedMinutes: number;
  rawMinutes: number;
  amountDue: number;
  effectiveHourlyRate: number;
  isPeakActive: boolean;
  extraPlayers: number;
} {
  const safeSeconds = Math.max(0, Math.floor(elapsedSec));
  const rawMinutes = Math.max(1, Math.ceil(safeSeconds / 60));
  const minMins = Math.max(0, options?.rules?.minMinutes ?? 0);
  const billedMinutes = Math.max(rawMinutes, minMins);

  const { effectiveHourlyRate, isPeakActive, extraPlayers } =
    getEffectiveHourlyRate({
      baseRate: hourlyRate,
      rules: options?.rules,
      playerCount: options?.playerCount ?? 2,
      atDate: options?.startedAt ? new Date(options.startedAt) : new Date(),
    });

  const amountDue = Number(((billedMinutes / 60) * effectiveHourlyRate).toFixed(2));
  return {
    billedMinutes,
    rawMinutes,
    amountDue,
    effectiveHourlyRate,
    isPeakActive,
    extraPlayers,
  };
}
