export function formatPlayerAuditReason(
  playerName?: string | null,
  playerPhone?: string | null,
  playerCount?: number | null
): string {
  const name = playerName?.trim();
  const phone = playerPhone?.trim();
  const count =
    playerCount && Number.isFinite(playerCount) && playerCount > 0
      ? Math.round(playerCount)
      : null;

  const parts: string[] = [];
  if (name) parts.push(`Player: ${name}`);
  if (phone) parts.push(`Mobile: ${phone}`);
  if (count && count !== 2) parts.push(`Players: ${count}`);
  return parts.length > 0 ? parts.join(" | ") : "Table timer started";
}

export function parsePlayerAuditReason(reason?: string | null): {
  playerName: string | null;
  playerPhone: string | null;
  playerCount: number;
} {
  if (!reason) return { playerName: null, playerPhone: null, playerCount: 2 };
  const nameMatch = reason.match(/Player:\s*([^|]+)/i);
  const phoneMatch = reason.match(/Mobile:\s*([^|]+)/i);
  const countMatch = reason.match(/Players:\s*(\d+)/i);
  const parsedCount = countMatch ? Number(countMatch[1]) : 2;
  return {
    playerName: nameMatch ? nameMatch[1].trim() || null : null,
    playerPhone: phoneMatch ? phoneMatch[1].trim() || null : null,
    playerCount:
      Number.isFinite(parsedCount) && parsedCount >= 1 && parsedCount <= 12
        ? parsedCount
        : 2,
  };
}

export function sanitizePhoneInput(raw: string): string {
  return raw.replace(/[^\d+\s-]/g, "").slice(0, 16);
}

export function isValidOptionalPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return true;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

export function toWhatsAppDigits(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function calculateSplitShares(
  totalAmount: number,
  splitCount: number
): number[] {
  const n = Math.max(1, Math.min(12, Math.floor(splitCount)));
  const totalPaise = Math.max(0, Math.round(totalAmount * 100));
  const base = Math.floor(totalPaise / n);
  const remainder = totalPaise - base * n;
  return Array.from({ length: n }, (_, idx) =>
    Number(((base + (idx < remainder ? 1 : 0)) / 100).toFixed(2))
  );
}

export function buildWhatsAppBillReceipt({
  clubName,
  tableLabel,
  playerName,
  loserName,
  durationText,
  totalAmount,
  statusLabel,
  splitCount,
}: {
  clubName: string;
  tableLabel: string;
  playerName?: string | null;
  loserName?: string | null;
  durationText: string;
  totalAmount: number;
  statusLabel: string;
  splitCount?: number;
}): string {
  const cleanLoser = loserName?.trim();
  const lines = [
    `*${clubName}* — Digital Receipt`,
    `Table: ${tableLabel}`,
    ...(playerName ? [`Player: ${playerName}`] : []),
    ...(cleanLoser ? [`Loser / Payer: ${cleanLoser}`] : []),
    `Duration: ${durationText}`,
    `Total Bill: ₹${totalAmount.toFixed(2)}`,
    ...(splitCount && splitCount > 1
      ? [
          `Split (${splitCount} players): ₹${(totalAmount / splitCount).toFixed(
            2
          )} avg/person`,
        ]
      : []),
    `Status: ${statusLabel}`,
    `Powered by Framely`,
  ];
  return lines.join("\n");
}
