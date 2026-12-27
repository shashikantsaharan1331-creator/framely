import { NextRequest, NextResponse } from "next/server";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { getClubMetaConfig, resolveClub } from "@/lib/club-config";
import { listSupportTickets } from "@/lib/security";
import { logAuditEvent } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const clubKey = req.nextUrl.searchParams.get("clubKey");
    const club = await resolveClub(clubKey);
    if (!club) {
      return NextResponse.json({ error: "Club not found" }, { status: 404 });
    }

    const auth = await verifyClubStaffOrOwnerPin(req, club.id, true);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error || "Owner authentication required" },
        { status: auth.locked ? 429 : 401 }
      );
    }

    const tickets = await listSupportTickets(club.id);
    return NextResponse.json({ tickets });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load tickets" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: {
      clubId?: unknown;
      clubKey?: unknown;
      type?: unknown;
      subject?: unknown;
      message?: unknown;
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
        { error: auth.error || "Owner authentication required" },
        { status: auth.locked ? 429 : 401 }
      );
    }

    const type = body.type === "issue" ? "issue" : "feedback";
    const subject =
      typeof body.subject === "string" ? body.subject.trim() : "";
    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (subject.length < 2 || subject.length > 100) {
      return NextResponse.json(
        { error: "Subject must be 2 to 100 characters" },
        { status: 400 }
      );
    }
    if (message.length < 5 || message.length > 1500) {
      return NextResponse.json(
        { error: "Details must be 5 to 1500 characters" },
        { status: 400 }
      );
    }

    const meta = await getClubMetaConfig(club.id, club.name, club.created_at);

    await logAuditEvent({
      sessionId: null,
      action: "club_support_ticket",
      reason: JSON.stringify({
        clubId: club.id,
        clubName: club.name,
        slug: meta.slug,
        ownerName: meta.ownerContact?.ownerName ?? null,
        ownerEmail: meta.ownerContact?.email ?? null,
        ownerPhone: meta.ownerContact?.phone ?? null,
        type,
        subject,
        message,
        status: "open",
      }),
    });

    const tickets = await listSupportTickets(club.id);
    return NextResponse.json({ ok: true, tickets }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit ticket" },
      { status: 500 }
    );
  }
}
