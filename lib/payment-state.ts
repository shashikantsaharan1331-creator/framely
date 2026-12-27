export type PaymentLogEntry = {
  action: string;
  reason: string | null;
  created_at: string;
};

export type PaymentVerificationState = {
  claimed: boolean;
  claimMethod: "upi" | "cash" | null;
  claimRef: string | null;
  claimedAmount: number | null;
  claimedBy: string | null;
  claimedAt: string | null;
  rejected: boolean;
  rejectReason: string | null;
  rejectedAt: string | null;
};

export function computePaymentVerificationState(
  logs: PaymentLogEntry[]
): PaymentVerificationState {
  const relevant = [...logs]
    .filter(
      (l) => l.action === "payment_claimed" || l.action === "payment_rejected"
    )
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

  const state: PaymentVerificationState = {
    claimed: false,
    claimMethod: null,
    claimRef: null,
    claimedAmount: null,
    claimedBy: null,
    claimedAt: null,
    rejected: false,
    rejectReason: null,
    rejectedAt: null,
  };

  for (const log of relevant) {
    let parsed: {
      method?: string;
      reference?: string | null;
      amount?: number | null;
      payerName?: string | null;
      note?: string | null;
    } = {};
    if (log.reason) {
      try {
        parsed = JSON.parse(log.reason);
      } catch {
        parsed = { note: log.reason };
      }
    }

    if (log.action === "payment_claimed") {
      state.claimed = true;
      state.claimMethod = parsed.method === "cash" ? "cash" : "upi";
      state.claimRef = parsed.reference?.trim() || null;
      state.claimedAmount =
        typeof parsed.amount === "number" && Number.isFinite(parsed.amount)
          ? Number(parsed.amount.toFixed(2))
          : null;
      state.claimedBy = parsed.payerName?.trim() || null;
      state.claimedAt = log.created_at;
      state.rejected = false;
      state.rejectReason = null;
      state.rejectedAt = null;
    } else if (log.action === "payment_rejected") {
      state.claimed = false;
      state.claimMethod = null;
      state.claimRef = null;
      state.claimedAmount = null;
      state.claimedBy = null;
      state.claimedAt = null;
      state.rejected = true;
      state.rejectReason =
        parsed.note?.trim() ||
        "Counter couldn't confirm payment yet. Please show your receipt.";
      state.rejectedAt = log.created_at;
    }
  }

  return state;
}
