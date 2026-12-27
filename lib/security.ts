import crypto from "crypto";
import type { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";

const FAILURE_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 5;
export const MAX_STAFF_PIN_FAILURES = 10;

const memoryFailures = new Map<string, number[]>();

function getTokenSecret(): string {
  return (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPER_ADMIN_KEY ||
    "framely-dev-token-secret"
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(
  password: string,
  stored: string | null | undefined
): boolean {
  if (!password || !stored || !stored.startsWith("scrypt:")) return false;
  const parts = stored.split(":");
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const actual = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function signOwnerSessionToken(clubId: string, ttlHours = 24): string {
  const exp = Date.now() + ttlHours * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ clubId, exp })).toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getTokenSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOwnerSessionToken(
  token: string | null | undefined,
  expectedClubId?: string | null
): { ok: boolean; clubId: string | null } {
  if (!token) return { ok: false, clubId: null };
  const parts = token.split(".");
  if (parts.length !== 2) return { ok: false, clubId: null };
  const [payload, sig] = parts;
  if (!payload || !sig) return { ok: false, clubId: null };
  try {
    const expectedSig = crypto
      .createHmac("sha256", getTokenSecret())
      .update(payload)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return { ok: false, clubId: null };
    }
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { clubId?: string; exp?: number };
    if (!decoded.clubId || !decoded.exp || Date.now() > decoded.exp) {
      return { ok: false, clubId: null };
    }
    if (expectedClubId && decoded.clubId !== expectedClubId) {
      return { ok: false, clubId: null };
    }
    return { ok: true, clubId: decoded.clubId };
  } catch {
    return { ok: false, clubId: null };
  }
}

export function getClientIp(req: Request | NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

function escapeLikePattern(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}

export async function checkAuthRateLimit(scopeKey: string): Promise<{
  allowed: boolean;
  retryAfterSec: number;
}> {
  const now = Date.now();
  const windowStart = now - FAILURE_WINDOW_MS;

  const mem = (memoryFailures.get(scopeKey) ?? []).filter(
    (ts) => ts > windowStart
  );
  memoryFailures.set(scopeKey, mem);

  if (mem.length >= MAX_FAILURES) {
    const oldest = mem[0] ?? now;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((oldest + FAILURE_WINDOW_MS - now) / 1000)),
    };
  }

  // Server-filtered by scopeKey so failures from other clubs/IPs never hide or truncate this scope
  const cutoffIso = new Date(windowStart).toISOString();
  const { data: logs } = await supabaseAdmin
    .from("audit_logs")
    .select("created_at, reason")
    .eq("action", "auth_failed_attempt")
    .gte("created_at", cutoffIso)
    .ilike("reason", `%${escapeLikePattern(scopeKey)}%`)
    .order("created_at", { ascending: true })
    .limit(50);

  const dbTimestamps: number[] = [];
  for (const log of logs ?? []) {
    if (!log.reason) continue;
    try {
      const parsed = JSON.parse(log.reason) as { scopeKey?: string };
      if (parsed.scopeKey === scopeKey) {
        dbTimestamps.push(new Date(log.created_at).getTime());
      }
    } catch {
      // ignore non-JSON log
    }
  }

  if (dbTimestamps.length >= MAX_FAILURES) {
    const oldest = dbTimestamps[0] ?? now;
    return {
      allowed: false,
      retryAfterSec: Math.max(
        1,
        Math.ceil((oldest + FAILURE_WINDOW_MS - now) / 1000)
      ),
    };
  }

  return { allowed: true, retryAfterSec: 0 };
}

export async function recordAuthFailure(scopeKey: string): Promise<void> {
  const now = Date.now();
  const windowStart = now - FAILURE_WINDOW_MS;
  const mem = (memoryFailures.get(scopeKey) ?? []).filter(
    (ts) => ts > windowStart
  );
  mem.push(now);
  memoryFailures.set(scopeKey, mem);

  await logAuditEvent({
    sessionId: null,
    action: "auth_failed_attempt",
    reason: JSON.stringify({ scopeKey, ts: now }),
  });
}

export function clearMemoryAuthFailures(scopeKey: string): void {
  memoryFailures.delete(scopeKey);
}

export async function getStaffLockState(clubKey: string): Promise<{
  locked: boolean;
  failedCount: number;
  remainingAttempts: number;
}> {
  // Check dedicated table first if migrated
  const { data: lockRow, error: lockErr } = await supabaseAdmin
    .from("staff_lock_states")
    .select("failed_count, locked")
    .eq("club_id", clubKey)
    .maybeSingle();

  if (!lockErr && lockRow) {
    const failedCount = Number(lockRow.failed_count || 0);
    return {
      locked: Boolean(lockRow.locked || failedCount >= MAX_STAFF_PIN_FAILURES),
      failedCount,
      remainingAttempts: Math.max(0, MAX_STAFF_PIN_FAILURES - failedCount),
    };
  }

  // Filter server-side to this specific club's lock scope so other clubs never truncate it
  const scopeKey = `stafflock:${clubKey}`;
  const { data: logs } = await supabaseAdmin
    .from("audit_logs")
    .select("action, reason, created_at")
    .in("action", ["auth_failed_attempt", "auth_staff_unlocked"])
    .ilike("reason", `%${escapeLikePattern(scopeKey)}%`)
    .order("created_at", { ascending: false })
    .limit(50);

  let failedCount = 0;
  for (const log of logs ?? []) {
    if (!log.reason) continue;
    try {
      const parsed = JSON.parse(log.reason) as { scopeKey?: string };
      if (parsed.scopeKey !== scopeKey) continue;
      if (log.action === "auth_staff_unlocked") {
        break;
      }
      if (log.action === "auth_failed_attempt") {
        failedCount += 1;
      }
    } catch {
      // ignore malformed log
    }
  }

  const remainingAttempts = Math.max(0, MAX_STAFF_PIN_FAILURES - failedCount);
  return {
    locked: failedCount >= MAX_STAFF_PIN_FAILURES,
    failedCount,
    remainingAttempts,
  };
}

export async function recordStaffPinFailure(clubKey: string): Promise<{
  locked: boolean;
  failedCount: number;
  remainingAttempts: number;
}> {
  const scopeKey = `stafflock:${clubKey}`;
  await logAuditEvent({
    sessionId: null,
    action: "auth_failed_attempt",
    reason: JSON.stringify({ scopeKey, ts: Date.now() }),
  });
  const state = await getStaffLockState(clubKey);
  void supabaseAdmin.from("staff_lock_states").upsert(
    {
      club_id: clubKey,
      failed_count: state.failedCount,
      locked: state.locked,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "club_id" }
  );
  return state;
}

export async function unlockStaffWithOwnerPin(clubKey: string): Promise<void> {
  const scopeKey = `stafflock:${clubKey}`;
  await Promise.all([
    logAuditEvent({
      sessionId: null,
      action: "auth_staff_unlocked",
      reason: JSON.stringify({ scopeKey, clubId: clubKey, ts: Date.now() }),
    }),
    supabaseAdmin.from("staff_lock_states").upsert(
      {
        club_id: clubKey,
        failed_count: 0,
        locked: false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "club_id" }
    ),
  ]);
}

export function getExpectedSuperAdminKey(): string | null {
  const envKey = process.env.SUPER_ADMIN_KEY?.trim();
  if (envKey) return envKey;
  if (process.env.NODE_ENV !== "production") {
    return "framely-admin-2026";
  }
  return null;
}

export async function verifySuperAdminRequest(req: NextRequest): Promise<{
  ok: boolean;
  locked?: boolean;
  retryAfterSec?: number;
  error?: string;
}> {
  const expected = getExpectedSuperAdminKey();
  if (!expected) {
    return {
      ok: false,
      error: "SUPER_ADMIN_KEY is not configured on the server.",
    };
  }

  const scopeKey = `superadmin:${getClientIp(req)}`;
  const rate = await checkAuthRateLimit(scopeKey);
  if (!rate.allowed) {
    return {
      ok: false,
      locked: true,
      retryAfterSec: rate.retryAfterSec,
      error: `Too many wrong Admin attempts. Try again in ${Math.ceil(
        rate.retryAfterSec / 60
      )} min.`,
    };
  }

  const provided = req.headers.get("x-admin-key")?.trim() || "";
  if (!provided) {
    await recordAuthFailure(scopeKey);
    return { ok: false, error: "Invalid Super Admin key" };
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    await recordAuthFailure(scopeKey);
    return { ok: false, error: "Invalid Super Admin key" };
  }

  clearMemoryAuthFailures(scopeKey);
  return { ok: true };
}

export type PlatformSettings = {
  allowPublicSignup: boolean;
  signupInviteCode: string | null;
  supportWhatsapp: string | null;
  supportEmail: string | null;
};

export type SupportTicket = {
  id: string;
  clubId: string;
  clubName: string;
  slug: string;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerPhone: string | null;
  type: "feedback" | "issue";
  subject: string;
  message: string;
  status: string;
  createdAt: string;
};

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const settings: PlatformSettings = {
    allowPublicSignup: true,
    signupInviteCode: null,
    supportWhatsapp: null,
    supportEmail: null,
  };

  // Query newest updates first so updates past the 50th edit are never truncated
  const { data: logs } = await supabaseAdmin
    .from("audit_logs")
    .select("reason, created_at")
    .eq("action", "platform_settings_updated")
    .order("created_at", { ascending: false })
    .limit(50);

  for (const log of [...(logs ?? [])].reverse()) {
    if (!log.reason) continue;
    try {
      const parsed = JSON.parse(log.reason) as Partial<PlatformSettings>;
      if (typeof parsed.allowPublicSignup === "boolean") {
        settings.allowPublicSignup = parsed.allowPublicSignup;
      }
      if (parsed.signupInviteCode !== undefined) {
        settings.signupInviteCode = parsed.signupInviteCode || null;
      }
      if (parsed.supportWhatsapp !== undefined) {
        settings.supportWhatsapp = parsed.supportWhatsapp || null;
      }
      if (parsed.supportEmail !== undefined) {
        settings.supportEmail = parsed.supportEmail || null;
      }
    } catch {
      // ignore invalid log
    }
  }

  return settings;
}

export async function listSupportTickets(
  clubId?: string
): Promise<SupportTicket[]> {
  // Check dedicated table first if migrated
  let tableQuery = supabaseAdmin
    .from("support_tickets")
    .select("*")
    .order("created_at", { ascending: false });
  if (clubId) tableQuery = tableQuery.eq("club_id", clubId);
  const { data: tableRows, error: tableErr } = await tableQuery;

  if (!tableErr && tableRows && tableRows.length > 0) {
    return tableRows.map((row) => ({
      id: String(row.id),
      clubId: String(row.club_id),
      clubName: String(row.club_name || "Snooker Club"),
      slug: String(row.slug || ""),
      ownerName: row.owner_name ? String(row.owner_name) : null,
      ownerEmail: row.owner_email ? String(row.owner_email) : null,
      ownerPhone: row.owner_phone ? String(row.owner_phone) : null,
      type: row.type === "issue" ? "issue" : "feedback",
      subject: String(row.subject),
      message: String(row.message),
      status: String(row.status || "open"),
      createdAt: String(row.created_at),
    }));
  }

  // Paginated server-filtered fallback in audit_logs (never drops older club tickets past 100)
  const batchSize = 500;
  const tickets: SupportTicket[] = [];
  let offset = 0;

  while (true) {
    let query = supabaseAdmin
      .from("audit_logs")
      .select("id, reason, created_at")
      .eq("action", "club_support_ticket")
      .order("created_at", { ascending: false })
      .range(offset, offset + batchSize - 1);

    if (clubId) {
      query = query.ilike("reason", `%${escapeLikePattern(clubId)}%`);
    }

    const { data: logs, error } = await query;
    if (error || !logs || logs.length === 0) break;

    for (const log of logs) {
      if (!log.reason) continue;
      try {
        const parsed = JSON.parse(log.reason) as Partial<SupportTicket>;
        if (!parsed.clubId || !parsed.subject || !parsed.message) continue;
        if (clubId && parsed.clubId !== clubId) continue;
        tickets.push({
          id: log.id,
          clubId: parsed.clubId,
          clubName: parsed.clubName || "Snooker Club",
          slug: parsed.slug || "",
          ownerName: parsed.ownerName ?? null,
          ownerEmail: parsed.ownerEmail ?? null,
          ownerPhone: parsed.ownerPhone ?? null,
          type: parsed.type === "issue" ? "issue" : "feedback",
          subject: parsed.subject,
          message: parsed.message,
          status: parsed.status || "open",
          createdAt: log.created_at,
        });
      } catch {
        // ignore malformed log
      }
    }

    if (logs.length < batchSize) break;
    offset += batchSize;
  }

  return tickets;
}
