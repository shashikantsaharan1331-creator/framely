import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { resolveClub, slugifyClubName } from "@/lib/club-config";

export async function GET(req: NextRequest) {
  try {
    const clubKey = req.nextUrl.searchParams.get("clubKey");
    const club = clubKey ? await resolveClub(clubKey) : await resolveClub(null);

    let query = supabaseAdmin
      .from("tables")
      .select("id, club_id, label, rate_per_min, status, clubs(name)")
      .order("label", { ascending: true });

    if (club && clubKey) {
      query = query.eq("club_id", club.id);
    } else if (club && !clubKey) {
      query = query.eq("club_id", club.id);
    }

    const { data: tables, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      club: club
        ? { id: club.id, name: club.name, slug: slugifyClubName(club.name) }
        : null,
      tables: tables ?? [],
      serverNow: new Date().toISOString(),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
