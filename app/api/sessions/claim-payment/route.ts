import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  try {
    let body: {
      sessionId?: unknown;
      method?: unknown;
      reference?: unknown;
      payerName?: unknown;
      amount?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const sessionId =
      typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    const method =
      typeof body.method === "string" ? body.method.trim().toLowerCase() : "";

    if (!sessionId) {
      return NextResponse.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }
    if (method !== "upi" && method !== "cash") {
      return NextResponse.json(
        { error: "method must be 'upi' or 'cash'" },
        { status: 400 }
      );
    }

    const reference =
      typeof body.reference === "string"
        ? body.reference.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 24)
        : "";
    const payerName =
      typeof body.payerName === "string" ? body.payerName.trim().slice(0, 40) : "";

    const { data: session, error: sessionErr } = await supabaseAdmin
      .from("sessions")
      .select("id, status, stopped_at, amount_due")
      .eq("id", sessionId)
      .maybeSingle();

    if (sessionErr) {
      return NextResponse.json({ error: sessionErr.message }, { status: 500 });
    }
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    if (session.status === "paid") {
      return NextResponse.json({ ok: true, alreadyPaid: true });
    }
    if (session.status !== "stop_requested" || !session.stopped_at) {
      return NextResponse.json(
        { error: "Wait for the counter to lock your final bill first." },
        { status: 409 }
      );
    }

    const rawAmt = Number(body.amount);
    const amount =
      Number.isFinite(rawAmt) && rawAmt > 0
        ? Number(rawAmt.toFixed(2))
        : session.amount_due != null
        ? Number(Number(session.amount_due).toFixed(2))
        : null;

    await logAuditEvent({
      sessionId: session.id,
      action: "payment_claimed",
      reason: JSON.stringify({
        method,
        reference: reference || null,
        payerName: payerName || null,
        amount,
      }),
    });

    return NextResponse.json({
      ok: true,
      claimed: true,
      method,
      reference: reference || null,
      amount,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}
