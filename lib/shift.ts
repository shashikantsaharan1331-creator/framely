import { supabaseAdmin } from "@/lib/supabase-admin";

export type ShiftHandoverRecord = {
  id: string;
  clubId: string;
  staffName: string;
  shiftStartedAt: string;
  shiftEndedAt: string;
  expectedCash: number;
  countedCash: number | null;
  variance: number | null;
  cashCount: number;
  upiTotal: number;
  upiCount: number;
  cancelledCount: number;
  notes: string | null;
};

export type CurrentShiftSummary = {
  shiftStartedAt: string;
  expectedCash: number;
  cashCount: number;
  upiTotal: number;
  upiCount: number;
  cancelledCount: number;
};

export async function getClubShiftData(
  clubId: string,
  clubCreatedAt: string
): Promise<{
  currentShift: CurrentShiftSummary;
  handovers: ShiftHandoverRecord[];
}> {
  const { data: shiftLogs } = await supabaseAdmin
    .from("audit_logs")
    .select("id, reason, created_at")
    .eq("action", "shift_closed")
    .order("created_at", { ascending: false })
    .limit(100);

  const handovers: ShiftHandoverRecord[] = [];
  for (const log of shiftLogs ?? []) {
    if (!log.reason) continue;
    try {
      const parsed = JSON.parse(log.reason) as Partial<ShiftHandoverRecord>;
      if (parsed.clubId !== clubId) continue;
      handovers.push({
        id: log.id,
        clubId,
        staffName: parsed.staffName || "Staff",
        shiftStartedAt: parsed.shiftStartedAt || clubCreatedAt,
        shiftEndedAt: parsed.shiftEndedAt || log.created_at,
        expectedCash: Number(parsed.expectedCash ?? 0),
        countedCash:
          parsed.countedCash != null ? Number(parsed.countedCash) : null,
        variance: parsed.variance != null ? Number(parsed.variance) : null,
        cashCount: Number(parsed.cashCount ?? 0),
        upiTotal: Number(parsed.upiTotal ?? 0),
        upiCount: Number(parsed.upiCount ?? 0),
        cancelledCount: Number(parsed.cancelledCount ?? 0),
        notes: parsed.notes ?? null,
      });
    } catch {
      // ignore non-JSON log
    }
  }

  const shiftStartedAt = handovers[0]?.shiftEndedAt ?? clubCreatedAt;

  const { data: tables } = await supabaseAdmin
    .from("tables")
    .select("id")
    .eq("club_id", clubId);

  const tableIds = (tables ?? []).map((t) => t.id);

  let expectedCash = 0;
  let cashCount = 0;
  let upiTotal = 0;
  let upiCount = 0;
  let cancelledCount = 0;

  if (tableIds.length > 0) {
    const { data: sessions } = await supabaseAdmin
      .from("sessions")
      .select("status, payment_method, amount_due, stopped_at, created_at")
      .in("table_id", tableIds)
      .in("status", ["paid", "cancelled"])
      .gte("stopped_at", shiftStartedAt);

    for (const s of sessions ?? []) {
      const amt = Number(s.amount_due ?? 0);
      if (s.status === "paid") {
        if (s.payment_method === "cash") {
          expectedCash += amt;
          cashCount += 1;
        } else if (s.payment_method === "upi") {
          upiTotal += amt;
          upiCount += 1;
        }
      } else if (s.status === "cancelled") {
        cancelledCount += 1;
      }
    }
  }

  return {
    currentShift: {
      shiftStartedAt,
      expectedCash: Number(expectedCash.toFixed(2)),
      cashCount,
      upiTotal: Number(upiTotal.toFixed(2)),
      upiCount,
      cancelledCount,
    },
    handovers,
  };
}
