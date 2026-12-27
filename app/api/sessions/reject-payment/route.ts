import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";
import { verifyClubStaffOrOwnerPin } from "@/lib/staff-auth";

export async function POST(req: NextRequest) {
  try {
    let body: { sessionId?: unknown; reason?: unknown; clubId?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const sessionId =
      typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }

    const { data: session, error: sessionErr } = await supabaseAdmin
      .from("sessions")
      .select("id, table_id, status")
      .eq("id", sessionId)
      .maybeSingle();

    if (sessionErr) {
      return NextResponse.json({ error: sessionErr.message }, { status: 500 });
    }
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const { data: table, error: tableErr } = await supabaseAdmin
      .from("tables")
      .select("id, club_id")
      .eq("id", session.table_id)
      .maybeSingle();

    if (tableErr || !table) {
      return NextResponse.json(
        { error: tableErr?.message || "Table not found" },
        { status: tableErr ? 500 : 404 }
      );
    }

    const auth = await verifyClubStaffOrOwnerPin(
      req,
      (typeof body.clubId === "string" ? body.clubId : null) ?? table.club_id
    );
    if (!auth.ok) {
      return NextResponse.json(
        { error: "Staff or Owner PIN required" },
        { status: 401 }
      );
    }

    if (session.status === "paid" || session.status === "cancelled") {
      return NextResponse.json(
        { error: "Session is already closed" },
        { status: 409 }
      );
    }

    const note =
      typeof body.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 140)
        : "Not received yet — please show your UPI confirmation screen at the counter.";

    await logAuditEvent({
      sessionId: session.id,
      action: "payment_rejected",
      reason: JSON.stringify({ note }),
    });

    return NextResponse.json({ ok: true, rejected: true, note });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
