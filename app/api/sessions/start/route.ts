import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";
import {
  formatPlayerAuditReason,
  isValidOptionalPhone,
} from "@/lib/player-info";
import { getClubMetaConfig } from "@/lib/club-config";

export async function POST(req: Request) {
  try {
    let body: {
      tableId?: unknown;
      playerName?: unknown;
      playerPhone?: unknown;
      playerCount?: unknown;
      requirePlayerDetails?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const tableId = typeof body.tableId === "string" ? body.tableId.trim() : "";
    const playerName =
      typeof body.playerName === "string" ? body.playerName.trim() : "";
    const playerPhone =
      typeof body.playerPhone === "string" ? body.playerPhone.trim() : "";
    const rawCount = Number(body.playerCount ?? 2);
    const playerCount =
      Number.isFinite(rawCount) && rawCount >= 1 && rawCount <= 12
        ? Math.round(rawCount)
        : 2;
    const requirePlayerDetails = body.requirePlayerDetails === true;

    if (!tableId) {
      return NextResponse.json({ error: "tableId is required" }, { status: 400 });
    }
    if (requirePlayerDetails && playerName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name (at least 2 characters)" },
        { status: 400 }
      );
    }
    if (playerName.length > 60) {
      return NextResponse.json(
        { error: "Name must be 60 characters or less" },
        { status: 400 }
      );
    }
    if (!isValidOptionalPhone(playerPhone)) {
      return NextResponse.json(
        { error: "Mobile number must be 10 to 15 digits (or leave blank)" },
        { status: 400 }
      );
    }

    const { data: table, error: tableErr } = await supabaseAdmin
      .from("tables")
      .select("id, club_id, status, rate_per_min")
      .eq("id", tableId)
      .maybeSingle();

    if (tableErr) {
      return NextResponse.json({ error: tableErr.message }, { status: 500 });
    }
    if (!table) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }

    const { data: club } = await supabaseAdmin
      .from("clubs")
      .select("id, name, created_at")
      .eq("id", table.club_id)
      .maybeSingle();

    if (club) {
      const config = await getClubMetaConfig(club.id, club.name, club.created_at);
      if (!config.subscription.isActiveOrTrial) {
        return NextResponse.json(
          {
            error:
              "Club trial/subscription has expired. Please renew in the Owner Vault.",
          },
          { status: 402 }
        );
      }
    }

    const { data: existingSession, error: existingErr } = await supabaseAdmin
      .from("sessions")
      .select("id, status")
      .eq("table_id", tableId)
      .in("status", [
        "active",
        "running",
        "stop_requested",
        "unpaid",
        "awaiting_payment",
      ])
      .limit(1)
      .maybeSingle();

    if (existingErr) {
      return NextResponse.json({ error: existingErr.message }, { status: 500 });
    }
    if (existingSession || table.status !== "idle") {
      return NextResponse.json(
        { error: "Table already has an active session" },
        { status: 409 }
      );
    }

    const startedAt = new Date().toISOString();
    const { data: session, error: insertErr } = await supabaseAdmin
      .from("sessions")
      .insert({
        table_id: tableId,
        status: "running",
        started_at: startedAt,
      })
      .select(
        "id, table_id, started_at, stopped_at, amount_due, status, payment_method"
      )
      .single();

    if (insertErr || !session) {
      return NextResponse.json(
        { error: insertErr?.message || "Failed to create session" },
        { status: 500 }
      );
    }

    const { error: updateErr } = await supabaseAdmin
      .from("tables")
      .update({ status: "running" })
      .eq("id", tableId);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    await logAuditEvent({
      sessionId: session.id,
      action: "session_started",
      reason: formatPlayerAuditReason(playerName, playerPhone, playerCount),
    });

    if (playerName || playerPhone) {
      await supabaseAdmin
        .from("sessions")
        .update({
          player_name: playerName || null,
          player_phone: playerPhone || null,
        })
        .eq("id", session.id);
    }

    return NextResponse.json(
      {
        session: {
          ...session,
          player_name: playerName || null,
          player_phone: playerPhone || null,
          player_count: playerCount,
        },
        tableStatus: "running",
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
