import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { hashPin } from "@/lib/staff-auth";
import { isValidUpiId } from "@/lib/upi";
import { logAuditEvent } from "@/lib/audit";
import { slugifyClubName } from "@/lib/club-config";

export async function POST(req: Request) {
  try {
    let body: {
      clubName?: unknown;
      upiId?: unknown;
      workerPin?: unknown;
      ownerPin?: unknown;
      tableCount?: unknown;
      hourlyRate?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const clubName = typeof body.clubName === "string" ? body.clubName.trim() : "";
    const upiId = typeof body.upiId === "string" ? body.upiId.trim() : "";
    const workerPin =
      typeof body.workerPin === "string" ? body.workerPin.replace(/\D/g, "") : "";
    const ownerPin =
      typeof body.ownerPin === "string" ? body.ownerPin.replace(/\D/g, "") : "";
    const tableCount = Math.min(20, Math.max(1, Number(body.tableCount ?? 2)));
    const hourlyRate = Number(body.hourlyRate ?? 140);

    if (clubName.length < 2 || clubName.length > 80) {
      return NextResponse.json(
        { error: "Club name must be 2 to 80 characters" },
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
