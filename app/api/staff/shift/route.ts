import { NextRequest, NextResponse } from "next/server";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { resolveClub } from "@/lib/club-config";
import { getClubShiftData } from "@/lib/shift";
import { logAuditEvent } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const clubKey = req.nextUrl.searchParams.get("clubKey");
    const club = await resolveClub(clubKey);
    if (!club) {
      return NextResponse.json({ error: "Club not found" }, { status: 404 });
    }

    const auth = await verifyClubStaffOrOwnerPin(req, club.id);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error || "Invalid PIN" },
        { status: auth.locked ? 429 : 401 }
      );
    }

    const shiftData = await getClubShiftData(club.id, club.created_at);
    return NextResponse.json({
      clubId: club.id,
      ...shiftData,
      serverNow: new Date().toISOString(),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: {
      clubId?: unknown;
      clubKey?: unknown;
      staffName?: unknown;
      countedCash?: unknown;
      notes?: unknown;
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

    const auth = await verifyClubStaffOrOwnerPin(req, club.id);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error || "Invalid PIN" },
        { status: auth.locked ? 429 : 401 }
      );
    }

    const staffName =
      typeof body.staffName === "string" ? body.staffName.trim() : "";
    const hasCountedCash =
      body.countedCash !== undefined &&
      body.countedCash !== null &&
      String(body.countedCash).trim() !== "";
    const countedCash = hasCountedCash ? Number(body.countedCash) : null;
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";

    if (staffName.length < 2 || staffName.length > 60) {
      return NextResponse.json(
        { error: "Staff name is required (2–60 characters)" },
        { status: 400 }
      );
    }
    if (
      countedCash !== null &&
      (!Number.isFinite(countedCash) || countedCash < 0)
    ) {
      return NextResponse.json(
        { error: "Counted cash must be 0 or greater" },
        { status: 400 }
      );
    }

    const { currentShift } = await getClubShiftData(club.id, club.created_at);
    const variance =
      countedCash !== null
        ? Number((countedCash - currentShift.expectedCash).toFixed(2))
        : null;

    if (variance !== null && Math.abs(variance) >= 1 && notes.length < 5) {
      return NextResponse.json(
        {
          error:
            "Cash variance detected — please enter a reason/note (min 5 characters)",
        },
        { status: 400 }
      );
    }

    const shiftEndedAt = new Date().toISOString();
    const record = {
      clubId: club.id,
      staffName,
      shiftStartedAt: currentShift.shiftStartedAt,
      shiftEndedAt,
      expectedCash: currentShift.expectedCash,
      countedCash:
        countedCash !== null ? Number(countedCash.toFixed(2)) : null,
      variance,
      cashCount: currentShift.cashCount,
      upiTotal: currentShift.upiTotal,
      upiCount: currentShift.upiCount,
      cancelledCount: currentShift.cancelledCount,
      notes: notes || null,
    };

    await logAuditEvent({
      sessionId: null,
      action: "shift_closed",
      reason: JSON.stringify(record),
    });

    const next = await getClubShiftData(club.id, club.created_at);
    return NextResponse.json({ handover: record, ...next }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
