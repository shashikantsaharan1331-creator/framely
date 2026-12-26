export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/;

export function isValidUpiId(upiId: string): boolean {
  return UPI_ID_REGEX.test(upiId.trim());
}

export function buildLockedUpiLink({
  upiId,
  payeeName,
  amount,
  note,
}: {
  upiId: string;
  payeeName: string;
  amount: number;
  note?: string;
}): string {
  const exactAmount = Math.max(0, amount).toFixed(2);
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: payeeName.trim() || "Snooker Club",
    am: exactAmount,
    mam: exactAmount,
    cu: "INR",
  });
  if (note?.trim()) {
    params.set("tn", note.trim());
  }
  return `upi://pay?${params.toString()}`;
}

export function parseUpiUri(raw: string): {
  upiId: string | null;
  payeeName: string | null;
} {
  const trimmed = raw.trim();
  if (!trimmed.toLowerCase().startsWith("upi://")) {
    return { upiId: isValidUpiId(trimmed) ? trimmed : null, payeeName: null };
  }
  try {
    const queryIndex = trimmed.indexOf("?");
    if (queryIndex === -1) return { upiId: null, payeeName: null };
    const params = new URLSearchParams(trimmed.slice(queryIndex + 1));
    const pa = params.get("pa")?.trim() ?? null;
    const pn = params.get("pn")?.trim() ?? null;
    return {
      upiId: pa && isValidUpiId(pa) ? pa : null,
      payeeName: pn || null,
    };
  } catch {
    return { upiId: null, payeeName: null };
  }
}
