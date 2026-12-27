import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { hashPin, verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { logAuditEvent } from "@/lib/audit";
import { resolveClub } from "@/lib/club-config";
import type { PricingRules } from "@/lib/billing";
import { hashPassword } from "@/lib/security";

export async function PATCH(req: NextRequest) {
  try {
    let body: {
      clubKey?: unknown;
      clubId?: unknown;
      tableId?: unknown;
      pricing?: Partial<PricingRules>;
      workerPin?: unknown;
      ownerPin?: unknown;
      ownerPassword?: unknown;
      ownerName?: unknown;
      ownerEmail?: unknown;
      ownerPhone?: unknown;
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
        { error: auth.error || "Owner PIN required" },
        { status: auth.locked ? 429 : 401 }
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

    const profileUpdates: Record<string, string> = {};
    if (typeof body.ownerName === "string" && body.ownerName.trim().length >= 2) {
      profileUpdates.ownerName = body.ownerName.trim().slice(0, 60);
    }
    if (typeof body.ownerEmail === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.ownerEmail.trim())) {
      profileUpdates.email = body.ownerEmail.trim().toLowerCase();
    }
    if (typeof body.ownerPhone === "string") {
      const digits = body.ownerPhone.replace(/\D/g, "");
      if (digits.length >= 10 && digits.length <= 15) {
        profileUpdates.phone = digits;
      }
    }
    if (typeof body.ownerPassword === "string" && body.ownerPassword.length >= 6) {
      profileUpdates.passwordHash = hashPassword(body.ownerPassword);
    }
    if (Object.keys(profileUpdates).length > 0) {
      await logAuditEvent({
        sessionId: null,
        action: "club_config_updated",
        reason: JSON.stringify({
          clubId: club.id,
          ...profileUpdates,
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
