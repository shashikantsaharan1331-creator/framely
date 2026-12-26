import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { hashPin, verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { logAuditEvent } from "@/lib/audit";
import { resolveClub, type PlanStatus } from "@/lib/club-config";
import type { PricingRules } from "@/lib/billing";

export async function PATCH(req: NextRequest) {
  try {
    let body: {
      clubKey?: unknown;
      clubId?: unknown;
      tableId?: unknown;
      pricing?: Partial<PricingRules>;
      planStatus?: unknown;
      extendTrialDays?: unknown;
      workerPin?: unknown;
      ownerPin?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const clubKey =
      typeof body.clubKey === "string"
        ? body.clubKey
        : typeof body.clubId === "string"
        ? body.clubId
        : null;
    const club = await resolveClub(clubKey);
    if (!club) {
      return NextResponse.json({ error: "Club not found" }, { status: 404 });
    }

    const auth = await verifyClubStaffOrOwnerPin(req, club.id, true);
    if (!auth.ok) {
      return NextResponse.json(
        { error: "Owner PIN required" },
        { status: 401 }
      );
    }

    if (body.pricing) {
      const p = body.pricing;
      const sanitized: Partial<PricingRules> = {};
      if (p.minMinutes !== undefined) {
        sanitized.minMinutes = Math.max(0, Math.min(180, Math.round(Number(p.minMinutes) || 0)));
      }
      if (p.peakRate !== undefined) {
        sanitized.peakRate =
          p.peakRate === null || Number(p.peakRate) <= 0
            ? null
            : Number(Number(p.peakRate).toFixed(2));
      }
      if (p.peakStartHour !== undefined) {
        sanitized.peakStartHour = Math.max(0, Math.min(23, Math.floor(Number(p.peakStartHour) || 0)));
      }
      if (p.peakEndHour !== undefined) {
        sanitized.peakEndHour = Math.max(0, Math.min(23, Math.floor(Number(p.peakEndHour) || 0)));
      }
      if (p.extraPlayerRate !== undefined) {
        sanitized.extraPlayerRate = Math.max(
          0,
          Number((Number(p.extraPlayerRate) || 0).toFixed(2))
        );
      }

      await logAuditEvent({
        sessionId: null,
        action: "pricing_rules_updated",
        reason: JSON.stringify({
          clubId: club.id,
          tableId: typeof body.tableId === "string" ? body.tableId : undefined,
          pricing: sanitized,
        }),
      });
    }

    if (body.planStatus !== undefined || body.extendTrialDays !== undefined) {
      const status =
        body.planStatus === "active" ||
        body.planStatus === "expired" ||
        body.planStatus === "trial"
          ? (body.planStatus as PlanStatus)
          : undefined;
      const days = Number(body.extendTrialDays ?? 0);
      const trialEndsAt =
        days > 0
          ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
          : undefined;

      await logAuditEvent({
        sessionId: null,
        action: "club_subscription_updated",
        reason: JSON.stringify({
          clubId: club.id,
          ...(status ? { planStatus: status } : {}),
          ...(trialEndsAt ? { trialEndsAt } : {}),
        }),
      });
    }

    if (body.workerPin !== undefined || body.ownerPin !== undefined) {
      const pinUpdates: { worker_pin_hash?: string; owner_pin_hash?: string } = {};
      if (typeof body.workerPin === "string" && /^\d{4}$/.test(body.workerPin)) {
        pinUpdates.worker_pin_hash = hashPin(body.workerPin);
      }
      if (typeof body.ownerPin === "string" && /^\d{4}$/.test(body.ownerPin)) {
        pinUpdates.owner_pin_hash = hashPin(body.ownerPin);
      }
      if (Object.keys(pinUpdates).length > 0) {
        const { error: pinErr } = await supabaseAdmin
          .from("clubs")
          .update(pinUpdates)
          .eq("id", club.id);
        if (pinErr) {
          return NextResponse.json({ error: pinErr.message }, { status: 500 });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
