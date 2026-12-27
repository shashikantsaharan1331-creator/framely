import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";
import { getClubMetaConfig, resolveClub } from "@/lib/club-config";

export async function POST(req: NextRequest) {
  try {
    let body: {
      label?: unknown;
      ratePerHour?: unknown;
      ratePerMin?: unknown;
      clubId?: unknown;
      clubKey?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const requestedClubKey =
      typeof body.clubKey === "string"
        ? body.clubKey
        : typeof body.clubId === "string"
        ? body.clubId
        : null;
    const club = await resolveClub(requestedClubKey);
    if (!club) {
      return NextResponse.json(
        { error: "No club found in database" },
        { status: 404 }
      );
    }

    const auth = await verifyClubStaffOrOwnerPin(req, club.id, true);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.error || "Owner PIN required to add tables" },
        { status: auth.locked ? 429 : 401 }
      );
    }

    const config = await getClubMetaConfig(club.id, club.name, club.created_at);
    if (!config.subscription.isActiveOrTrial) {
      return NextResponse.json(
        {
          error:
            "Club trial or subscription has expired. Contact Framely Admin to renew before adding tables.",
        },
        { status: 402 }
      );
    }

    const label = typeof body.label === "string" ? body.label.trim() : "";
    const ratePerHour = Number(body.ratePerHour ?? body.ratePerMin);

    if (!label || label.length > 60) {
      return NextResponse.json(
        { error: "Table label is required (max 60 characters)" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(ratePerHour) || ratePerHour <= 0) {
      return NextResponse.json(
        { error: "Rate per hour must be a positive number" },
        { status: 400 }
      );
    }

    const clubId = club.id;

    const { data: table, error: insertErr } = await supabaseAdmin
      .from("tables")
      .insert({
        club_id: clubId,
        label,
        rate_per_min: Number(ratePerHour.toFixed(2)),
        status: "idle",
      })
      .select("id, club_id, label, rate_per_min, status, clubs(name, upi_id)")
      .single();

    if (insertErr || !table) {
      return NextResponse.json(
        { error: insertErr?.message || "Failed to create table" },
        { status: 500 }
      );
    }

    return NextResponse.json({ table }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    let body: {
      tableId?: unknown;
      label?: unknown;
      ratePerHour?: unknown;
      ratePerMin?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const tableId = typeof body.tableId === "string" ? body.tableId.trim() : "";
    if (!tableId) {
      return NextResponse.json({ error: "tableId is required" }, { status: 400 });
    }

    const { data: existingTbl } = await supabaseAdmin
      .from("tables")
      .select("club_id")
      .eq("id", tableId)
      .maybeSingle();

    const auth = await verifyClubStaffOrOwnerPin(
      req,
      existingTbl?.club_id ?? null,
      true
    );
    if (!auth.ok) {
      return NextResponse.json(
        { error: "Owner PIN required to edit tables" },
        { status: 401 }
      );
    }

    const updates: { label?: string; rate_per_min?: number } = {};
    if (body.label !== undefined) {
      const label = typeof body.label === "string" ? body.label.trim() : "";
      if (!label || label.length > 60) {
        return NextResponse.json(
          { error: "Table label must be 1-60 characters" },
          { status: 400 }
        );
      }
      updates.label = label;
    }

    const rawRate = body.ratePerHour ?? body.ratePerMin;
    if (rawRate !== undefined) {
      const ratePerHour = Number(rawRate);
      if (!Number.isFinite(ratePerHour) || ratePerHour <= 0) {
        return NextResponse.json(
          { error: "Rate per hour must be a positive number" },
          { status: 400 }
        );
      }
      updates.rate_per_min = Number(ratePerHour.toFixed(2));
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const { data: table, error: updateErr } = await supabaseAdmin
      .from("tables")
      .update(updates)
      .eq("id", tableId)
      .select("id, club_id, label, rate_per_min, status, clubs(name, upi_id)")
      .maybeSingle();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
    if (!table) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    return NextResponse.json({ table });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    let body: { tableId?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const tableId = typeof body.tableId === "string" ? body.tableId.trim() : "";
    if (!tableId) {
      return NextResponse.json({ error: "tableId is required" }, { status: 400 });
    }

    const { data: table, error: tableErr } = await supabaseAdmin
      .from("tables")
      .select("id, club_id, status")
      .eq("id", tableId)
      .maybeSingle();

    if (tableErr) {
      return NextResponse.json({ error: tableErr.message }, { status: 500 });
    }
    if (!table) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const auth = await verifyClubStaffOrOwnerPin(req, table.club_id, true);
    if (!auth.ok) {
      return NextResponse.json(
        { error: "Owner PIN required to remove tables" },
        { status: 401 }
      );
    }
    if (table.status !== "idle") {
      return NextResponse.json(
        { error: "Stop and settle the active session before removing this table" },
        { status: 409 }
      );
    }

    const { error: deleteErr } = await supabaseAdmin
      .from("tables")
      .delete()
      .eq("id", tableId);

    if (deleteErr) {
      const isFk =
        deleteErr.code === "23503" ||
        deleteErr.message.toLowerCase().includes("foreign key");
      return NextResponse.json(
        {
          error: isFk
            ? "Cannot remove a table that has past session records"
            : deleteErr.message,
        },
        { status: isFk ? 409 : 500 }
      );
    }

    return NextResponse.json({ deletedId: tableId });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
