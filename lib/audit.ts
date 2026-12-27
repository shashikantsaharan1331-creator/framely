import { supabaseAdmin } from "@/lib/supabase-admin";

export type AuditAction =
  | "session_started"
  | "pause_requested"
  | "pause_rejected"
  | "session_paused"
  | "session_resumed"
  | "stop_requested"
  | "session_stopped"
  | "payment_claimed"
  | "payment_rejected"
  | "session_paid_cash"
  | "session_paid_upi"
  | "session_cancelled"
  | "club_config_updated"
  | "pricing_rules_updated"
  | "club_subscription_updated"
  | "shift_closed"
  | "auth_failed_attempt"
  | "auth_staff_unlocked"
  | "platform_settings_updated"
  | "club_support_ticket"
  | "waitlist_updated";

export async function logAuditEvent({
  sessionId,
  action,
  reason,
}: {
  sessionId?: string | null;
  action: AuditAction;
  reason?: string | null;
}): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from("audit_logs").insert({
      session_id: sessionId ?? null,
      action,
      reason: reason ?? null,
    });
    if (error) {
      console.error("[audit_logs] insert error:", error.message);
    }
  } catch (err) {
    console.error("[audit_logs] unexpected error:", err);
  }
}
