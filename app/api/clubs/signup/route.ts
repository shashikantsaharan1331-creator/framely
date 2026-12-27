import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { hashPin } from "@/lib/staff-auth";
import { isValidUpiId } from "@/lib/upi";
import { logAuditEvent } from "@/lib/audit";
import { listAllClubsWithMeta, slugifyClubName } from "@/lib/club-config";
import { getPlatformSettings, hashPassword } from "@/lib/security";

export async function POST(req: Request) {
  try {
    let body: {
      clubName?: unknown;
      upiId?: unknown;
      workerPin?: unknown;
      ownerPin?: unknown;
      tableCount?: unknown;
      hourlyRate?: unknown;
      ownerName?: unknown;
      ownerContact?: unknown;
      password?: unknown;
      inviteCode?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const platform = await getPlatformSettings();
    const inviteCode =
      typeof body.inviteCode === "string" ? body.inviteCode.trim() : "";

    if (!platform.allowPublicSignup) {
      if (!platform.signupInviteCode || inviteCode !== platform.signupInviteCode) {
        return NextResponse.json(
          {
            error:
              "New club registrations are currently invite-only. Please enter a valid invite code or contact Framely support.",
          },
          { status: 403 }
        );
      }
    } else if (
      platform.signupInviteCode &&
      inviteCode !== platform.signupInviteCode
    ) {
      return NextResponse.json(
        { error: "Valid invite code is required to create a club." },
        { status: 403 }
      );
    }

    const clubName = typeof body.clubName === "string" ? body.clubName.trim() : "";
    const upiId = typeof body.upiId === "string" ? body.upiId.trim() : "";
    const ownerName =
      typeof body.ownerName === "string" ? body.ownerName.trim() : "";
    const rawContact =
      typeof body.ownerContact === "string" ? body.ownerContact.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const workerPin =
      typeof body.workerPin === "string" ? body.workerPin.replace(/\D/g, "") : "";
    const ownerPin =
      typeof body.ownerPin === "string" ? body.ownerPin.replace(/\D/g, "") : "";
    const tableCount = Math.min(20, Math.max(1, Number(body.tableCount ?? 2)));
    const hourlyRate = Number(body.hourlyRate ?? 140);

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawContact);
    const phoneDigits = rawContact.replace(/\D/g, "");
    const isPhone = !isEmail && phoneDigits.length >= 10 && phoneDigits.length <= 15;

    if (clubName.length < 2 || clubName.length > 80) {
      return NextResponse.json(
        { error: "Club name must be 2 to 80 characters" },
        { status: 400 }
      );
    }
    if (ownerName.length < 2 || ownerName.length > 60) {
      return NextResponse.json(
        { error: "Owner name must be 2 to 60 characters" },
        { status: 400 }
      );
    }
    if (!isEmail && !isPhone) {
      return NextResponse.json(
        { error: "Enter a valid owner email address or 10–15 digit mobile number" },
        { status: 400 }
      );
    }
    if (password.length < 6 || password.length > 100) {
      return NextResponse.json(
        { error: "Owner login password must be at least 6 characters" },
        { status: 400 }
      );
    }
    if (!isValidUpiId(upiId)) {
      return NextResponse.json(
        { error: "Enter a valid UPI ID (e.g. yourclub@okaxis)" },
        { status: 400 }
      );
    }
    if (workerPin.length !== 4 || ownerPin.length !== 4) {
      return NextResponse.json(
        { error: "Both Staff PIN and Owner PIN must be exactly 4 digits" },
        { status: 400 }
      );
    }
    if (workerPin === ownerPin) {
      return NextResponse.json(
        { error: "Staff PIN and Owner PIN must be different" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) {
      return NextResponse.json(
        { error: "Hourly rate must be a positive number" },
        { status: 400 }
      );
    }

    const emailValue = isEmail ? rawContact.toLowerCase() : undefined;
    const phoneValue = isPhone ? phoneDigits : undefined;

    const existingClubs = await listAllClubsWithMeta();
    const duplicate = existingClubs.find(({ meta }) => {
      if (emailValue && meta.ownerContact?.email?.toLowerCase() === emailValue) {
        return true;
      }
      if (phoneValue && meta.ownerContact?.phone === phoneValue) {
        return true;
      }
      return false;
    });
    if (duplicate) {
      return NextResponse.json(
        {
          error:
            "An account with this email or mobile number already exists. Sign in at /login.",
        },
        { status: 409 }
      );
    }

    const { data: club, error: clubErr } = await supabaseAdmin
      .from("clubs")
      .insert({
        name: clubName,
        upi_id: upiId,
        worker_pin_hash: hashPin(workerPin),
        owner_pin_hash: hashPin(ownerPin),
      })
      .select("id, name, upi_id, created_at")
      .single();

    if (clubErr || !club) {
      return NextResponse.json(
        { error: clubErr?.message || "Failed to create club" },
        { status: 500 }
      );
    }

    const baseSlug = slugifyClubName(clubName);
    const uniqueSlug = `${baseSlug}-${club.id.slice(0, 4)}`;
    const trialEndsAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    await logAuditEvent({
      sessionId: null,
      action: "club_config_updated",
      reason: JSON.stringify({
        clubId: club.id,
        slug: uniqueSlug,
        planStatus: "trial",
        trialEndsAt,
        ownerName,
        ...(emailValue ? { email: emailValue } : {}),
        ...(phoneValue ? { phone: phoneValue } : {}),
        passwordHash: hashPassword(password),
      }),
    });

    const initialTables = Array.from({ length: tableCount }, (_, idx) => ({
      club_id: club.id,
      label: `Table ${idx + 1}`,
      rate_per_min: Number(hourlyRate.toFixed(2)),
      status: "idle",
    }));

    const { data: createdTables, error: tablesErr } = await supabaseAdmin
      .from("tables")
      .insert(initialTables)
      .select("id, label, rate_per_min, status");

    if (tablesErr) {
      return NextResponse.json({ error: tablesErr.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        club: { ...club, slug: uniqueSlug },
        tables: createdTables ?? [],
        trialEndsAt,
        routes: {
          lobby: `/c/${uniqueSlug}/t`,
          staff: `/c/${uniqueSlug}/staff`,
          owner: `/c/${uniqueSlug}/owner`,
          tv: `/c/${uniqueSlug}/tv`,
          leaderboard: `/c/${uniqueSlug}/leaderboard`,
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
