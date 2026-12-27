import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { listAllClubsWithMeta, type PlanStatus } from "@/lib/club-config";
import {
  getPlatformSettings,
  hashPassword,
  listSupportTickets,
  verifySuperAdminRequest,
} from "@/lib/security";
import { hashPin } from "@/lib/staff-auth";
import { logAuditEvent } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const auth = await verifySuperAdminRequest(req);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error || "Unauthorized" },
        { status: auth.locked ? 429 : 401 }
      );
    }

    const [
      clubsWithMeta,
      platformSettings,
      supportTickets,
      { data: tables },
      { data: sessions },
    ] = await Promise.all([
      listAllClubsWithMeta(),
      getPlatformSettings(),
      listSupportTickets(),
      supabaseAdmin.from("tables").select("id, club_id, status"),
      supabaseAdmin.from("sessions").select("id, table_id, status, amount_due"),
    ]);

    const tableRows = tables ?? [];
    const sessionRows = sessions ?? [];
    const tableClubMap = new Map<string, string>();
    for (const t of tableRows) {
      tableClubMap.set(t.id, t.club_id);
    }

    const clubs = clubsWithMeta.map(({ club, meta }) => {
      const clubTables = tableRows.filter((t) => t.club_id === club.id);
      const clubSessions = sessionRows.filter(
        (s) => tableClubMap.get(s.table_id) === club.id
      );
      const paidRevenue = clubSessions
        .filter((s) => s.status === "paid")
        .reduce((sum, s) => sum + Number(s.amount_due ?? 0), 0);

      return {
        id: club.id,
        name: club.name,
        slug: meta.slug,
        upiId: club.upi_id,
        createdAt: club.created_at,
        ownerName: meta.ownerContact?.ownerName ?? null,
        ownerEmail: meta.ownerContact?.email ?? null,
        ownerPhone: meta.ownerContact?.phone ?? null,
        hasPassword: Boolean(meta.ownerContact?.passwordHash),
        tableCount: clubTables.length,
        activeTables: clubTables.filter((t) => t.status !== "idle").length,
        totalSessions: clubSessions.length,
        paidRevenue: Number(paidRevenue.toFixed(2)),
        subscription: meta.subscription,
      };
    });

    return NextResponse.json({
      platformSettings,
      clubs,
      supportTickets,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load admin overview" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await verifySuperAdminRequest(req);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error || "Unauthorized" },
        { status: auth.locked ? 429 : 401 }
      );
    }

    let body: {
      allowPublicSignup?: unknown;
      signupInviteCode?: unknown;
      supportWhatsapp?: unknown;
      supportEmail?: unknown;
      clubId?: unknown;
      planStatus?: unknown;
      extendDays?: unknown;
      workerPin?: unknown;
      ownerPin?: unknown;
      ownerPassword?: unknown;
      ownerEmail?: unknown;
      ownerPhone?: unknown;
      ownerName?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    if (
      typeof body.allowPublicSignup === "boolean" ||
      body.signupInviteCode !== undefined ||
      body.supportWhatsapp !== undefined ||
      body.supportEmail !== undefined
    ) {
      await logAuditEvent({
        sessionId: null,
        action: "platform_settings_updated",
        reason: JSON.stringify({
          ...(typeof body.allowPublicSignup === "boolean"
            ? { allowPublicSignup: body.allowPublicSignup }
            : {}),
          ...(body.signupInviteCode !== undefined
            ? {
                signupInviteCode:
                  typeof body.signupInviteCode === "string"
                    ? body.signupInviteCode.trim() || null
                    : null,
              }
            : {}),
          ...(body.supportWhatsapp !== undefined
            ? {
                supportWhatsapp:
                  typeof body.supportWhatsapp === "string"
                    ? body.supportWhatsapp.trim() || null
                    : null,
              }
            : {}),
          ...(body.supportEmail !== undefined
            ? {
                supportEmail:
                  typeof body.supportEmail === "string"
                    ? body.supportEmail.trim() || null
                    : null,
              }
            : {}),
        }),
      });
    }

    const clubId = typeof body.clubId === "string" ? body.clubId.trim() : "";
    if (clubId) {
      const status =
        body.planStatus === "active" ||
        body.planStatus === "trial" ||
        body.planStatus === "expired" ||
        body.planStatus === "suspended"
          ? (body.planStatus as PlanStatus)
          : undefined;
      const extendDays = Number(body.extendDays ?? 0);
      const trialEndsAt =
        Number.isFinite(extendDays) && extendDays > 0
          ? new Date(Date.now() + extendDays * 24 * 60 * 60 * 1000).toISOString()
          : undefined;

      if (status || trialEndsAt) {
        await logAuditEvent({
          sessionId: null,
          action: "club_subscription_updated",
          reason: JSON.stringify({
            clubId,
            ...(status ? { planStatus: status } : {}),
            ...(trialEndsAt ? { trialEndsAt } : {}),
          }),
        });
      }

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
          .eq("id", clubId);
        if (pinErr) {
          return NextResponse.json({ error: pinErr.message }, { status: 500 });
        }
      }

      const contactUpdate: Record<string, string> = {};
      if (typeof body.ownerName === "string" && body.ownerName.trim()) {
        contactUpdate.ownerName = body.ownerName.trim();
      }
      if (typeof body.ownerEmail === "string" && body.ownerEmail.trim()) {
        contactUpdate.email = body.ownerEmail.trim().toLowerCase();
      }
      if (typeof body.ownerPhone === "string" && body.ownerPhone.trim()) {
        contactUpdate.phone = body.ownerPhone.replace(/\D/g, "");
      }
      if (
        typeof body.ownerPassword === "string" &&
        body.ownerPassword.length >= 6
      ) {
        contactUpdate.passwordHash = hashPassword(body.ownerPassword);
      }
      if (Object.keys(contactUpdate).length > 0) {
        await logAuditEvent({
          sessionId: null,
          action: "club_config_updated",
          reason: JSON.stringify({ clubId, ...contactUpdate }),
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update admin settings" },
      { status: 500 }
    );
  }
}
