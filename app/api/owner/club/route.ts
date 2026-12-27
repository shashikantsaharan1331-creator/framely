import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { isValidUpiId } from "@/lib/upi";
import { resolveClub } from "@/lib/club-config";

export async function PATCH(req: NextRequest) {
  try {
    let body: {
      clubId?: unknown;
      clubKey?: unknown;
      name?: unknown;
      upiId?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const hasName = body.name !== undefined;
    const hasUpi = body.upiId !== undefined;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const upiId = typeof body.upiId === "string" ? body.upiId.trim() : "";
    const clubKey =
      typeof body.clubKey === "string"
        ? body.clubKey
        : typeof body.clubId === "string"
        ? body.clubId
        : null;

    if (!hasName && !hasUpi) {
      return NextResponse.json(
        { error: "Provide a club name or UPI ID to update" },
        { status: 400 }
      );
    }
    if (hasName && (!name || name.length > 80)) {
      return NextResponse.json(
        { error: "Club name must be between 1 and 80 characters" },
        { status: 400 }
      );
    }
    if (hasUpi && !isValidUpiId(upiId)) {
      return NextResponse.json(
        { error: "Enter a valid UPI ID (e.g. name@okaxis or 9876543210@ybl)" },
        { status: 400 }
      );
    }

    const club = await resolveClub(clubKey);
    if (!club) {
      return NextResponse.json({ error: "No club found" }, { status: 404 });
    }

    const auth = await verifyClubStaffOrOwnerPin(req, club.id, true);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error || "Owner PIN required to update club settings" },
        { status: auth.locked ? 429 : 401 }
      );
    }

    const updates: { upi_id?: string; name?: string } = {};
    if (hasName) updates.name = name;
    if (hasUpi) updates.upi_id = upiId;

    const { data: updatedClub, error: updateErr } = await supabaseAdmin
      .from("clubs")
      .update(updates)
      .eq("id", club.id)
      .select("id, name, upi_id")
      .single();

    if (updateErr || !updatedClub) {
      return NextResponse.json(
        { error: updateErr?.message || "Failed to update club settings" },
        { status: 500 }
      );
    }

    return NextResponse.json({ club: updatedClub });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
