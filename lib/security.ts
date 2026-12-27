import crypto from "crypto";
import type { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";

const FAILURE_WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 5;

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

  // Check persistent audit_logs too so serverless cold starts preserve lockouts
  const cutoffIso = new Date(windowStart).toISOString();
  const { data: logs } = await supabaseAdmin
    .from("audit_logs")
    .select("created_at, reason")
    .eq("action", "auth_failed_attempt")
    .gte("created_at", cutoffIso)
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
};

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const settings: PlatformSettings = {
    allowPublicSignup: true,
    signupInviteCode: null,
  };

  const { data: logs } = await supabaseAdmin
    .from("audit_logs")
    .select("reason, created_at")
    .eq("action", "platform_settings_updated")
    .order("created_at", { ascending: true })
    .limit(50);

  for (const log of logs ?? []) {
    if (!log.reason) continue;
    try {
      const parsed = JSON.parse(log.reason) as Partial<PlatformSettings>;
      if (typeof parsed.allowPublicSignup === "boolean") {
        settings.allowPublicSignup = parsed.allowPublicSignup;
      }
      if (parsed.signupInviteCode !== undefined) {
        settings.signupInviteCode = parsed.signupInviteCode || null;
      }
    } catch {
      // ignore invalid log
    }
  }

  return settings;
}
