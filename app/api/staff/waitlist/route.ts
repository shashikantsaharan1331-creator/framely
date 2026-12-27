import { NextRequest, NextResponse } from "next/server";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { resolveClub } from "@/lib/club-config";
import {
  addClubWaitlistEntry,
  listClubWaitlist,
  updateClubWaitlistStatus,
  type WaitlistStatus,
} from "@/lib/waitlist";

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
        { status: auth.staffLocked ? 423 : auth.locked ? 429 : 401 }
      );
    }

    const entries = await listClubWaitlist(club.id);
    return NextResponse.json({ entries });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load waitlist" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: {
      clubKey?: unknown;
      clubId?: unknown;
      action?: unknown;
      entryId?: unknown;
      playerName?: unknown;
      playerPhone?: unknown;
      playerCount?: unknown;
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
        : req.nextUrl.searchParams.get("clubKey");

    const club = await resolveClub(clubKey);
    if (!club) {
      return NextResponse.json({ error: "Club not found" }, { status: 404 });
    }

    const auth = await verifyClubStaffOrOwnerPin(req, club.id);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error || "Invalid PIN" },
        { status: auth.staffLocked ? 423 : auth.locked ? 429 : 401 }
      );
    }

    const action = typeof body.action === "string" ? body.action : "add";

    if (action === "add") {
      const playerName =
        typeof body.playerName === "string" ? body.playerName.trim() : "";
      if (playerName.length < 2 || playerName.length > 60) {
        return NextResponse.json(
          { error: "Player name must be 2 to 60 characters" },
          { status: 400 }
        );
      }

      const rawPhone =
        typeof body.playerPhone === "string" ? body.playerPhone.trim() : "";
      const phoneDigits = rawPhone.replace(/\D/g, "");
      if (rawPhone && (phoneDigits.length < 10 || phoneDigits.length > 15)) {
        return NextResponse.json(
          { error: "Enter a valid 10–15 digit phone number or leave blank" },
          { status: 400 }
        );
      }

      const playerCount = Number(body.playerCount ?? 2);
      const notes =
        typeof body.notes === "string" ? body.notes.trim().slice(0, 120) : null;

      await addClubWaitlistEntry({
        clubId: club.id,
        playerName,
        playerPhone: rawPhone ? phoneDigits : null,
        playerCount: Number.isFinite(playerCount) ? playerCount : 2,
        notes,
      });
    } else if (
      action === "notify" ||
      action === "seat" ||
      action === "remove"
    ) {
      const entryId = typeof body.entryId === "string" ? body.entryId : "";
      if (!entryId) {
        return NextResponse.json(
          { error: "entryId is required" },
          { status: 400 }
        );
      }
      const statusMap: Record<string, WaitlistStatus> = {
        notify: "notified",
        seat: "seated",
        remove: "removed",
      };
      const updated = await updateClubWaitlistStatus({
        clubId: club.id,
        entryId,
        status: statusMap[action],
      });
      if (!updated) {
        return NextResponse.json(
          { error: "Waitlist entry not found" },
          { status: 404 }
        );
      }
    } else {
      return NextResponse.json({ error: "Unsupported waitlist action" }, { status: 400 });
    }

    const entries = await listClubWaitlist(club.id);
    return NextResponse.json({ entries });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Waitlist update failed" },
      { status: 500 }
    );
  }
}
