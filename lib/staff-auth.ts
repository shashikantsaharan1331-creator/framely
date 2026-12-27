import crypto from "crypto";
import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  checkAuthRateLimit,
  clearMemoryAuthFailures,
  getClientIp,
  getStaffLockState,
  recordAuthFailure,
  recordStaffPinFailure,
  unlockStaffWithOwnerPin,
  verifyOwnerSessionToken,
} from "@/lib/security";

export function hashPin(pin: string): string {
  return `sha256:${crypto.createHash("sha256").update(pin).digest("hex")}`;
}

export function matchStoredPin(
  inputPin: string,
  storedHashOrPin: string | null | undefined,
  envFallback: string
): boolean {
  if (!inputPin) return false;
  if (storedHashOrPin && storedHashOrPin.startsWith("sha256:")) {
    return hashPin(inputPin) === storedHashOrPin;
  }
  // Legacy seed clubs ("1234" / "9999") also respect envFallback ("2728" / "9090")
  if (
    storedHashOrPin === "1234" ||
    storedHashOrPin === "9999" ||
    !storedHashOrPin
  ) {
    return inputPin === envFallback;
  }
  return inputPin === storedHashOrPin || inputPin === envFallback;
}

export function verifyStaffPin(req: NextRequest): boolean {
  const pin =
    req.headers.get("x-staff-pin") ?? req.nextUrl.searchParams.get("pin");
  const expectedPin = process.env.STAFF_PIN ?? "2728";
  return Boolean(pin && pin === expectedPin);
}

export function verifyOwnerPin(req: NextRequest): boolean {
  const pin =
    req.headers.get("x-owner-pin") ?? req.nextUrl.searchParams.get("pin");
  const expectedPin = process.env.OWNER_PIN ?? "9090";
  return Boolean(pin && pin === expectedPin);
}

export async function verifyClubStaffPinWithLockout({
  clubId,
  inputPin,
  workerPinHash,
  ownerPinHash,
  clientIp,
}: {
  clubId: string;
  inputPin: string;
  workerPinHash?: string | null;
  ownerPinHash?: string | null;
  clientIp: string;
}): Promise<{
  ok: boolean;
  role: "owner" | "staff" | null;
  clubId: string;
  locked?: boolean;
  staffLocked?: boolean;
  remainingAttempts?: number;
  retryAfterSec?: number;
  unlockedByOwner?: boolean;
  error?: string;
}> {
  const staffFallback = process.env.STAFF_PIN ?? "2728";
  const ownerFallback = process.env.OWNER_PIN ?? "9090";
  const ownerScopeKey = `pin:${clubId}:owner-override:${clientIp}`;

  const [staffLock, ownerRate] = await Promise.all([
    getStaffLockState(clubId),
    checkAuthRateLimit(ownerScopeKey),
  ]);

  const ownerMatch =
    Boolean(inputPin) && matchStoredPin(inputPin, ownerPinHash, ownerFallback);

  if (ownerMatch) {
    if (!ownerRate.allowed) {
      return {
        ok: false,
        role: null,
        clubId,
        locked: true,
        staffLocked: staffLock.locked,
        retryAfterSec: ownerRate.retryAfterSec,
        error: `Too many wrong Owner PIN attempts. Try again in ${Math.ceil(
          ownerRate.retryAfterSec / 60
        )} min.`,
      };
    }
    clearMemoryAuthFailures(ownerScopeKey);
    const wasLocked = staffLock.locked;
    if (staffLock.failedCount > 0) {
      await unlockStaffWithOwnerPin(clubId);
    }
    return {
      ok: true,
      role: "owner",
      clubId,
      unlockedByOwner: wasLocked,
    };
  }

  if (staffLock.locked) {
    if (!ownerRate.allowed) {
      return {
        ok: false,
        role: null,
        clubId,
        locked: true,
        staffLocked: true,
        remainingAttempts: 0,
        retryAfterSec: ownerRate.retryAfterSec,
        error: `Staff Vault is locked & Owner PIN attempts paused. Wait ${Math.ceil(
          ownerRate.retryAfterSec / 60
        )} min.`,
      };
    }
    await recordAuthFailure(ownerScopeKey);
    return {
      ok: false,
      role: null,
      clubId,
      locked: true,
      staffLocked: true,
      remainingAttempts: 0,
      error:
        "Staff Vault locked after 10 wrong PIN attempts. Enter the 4-digit Owner PIN to unlock.",
    };
  }

  const staffMatch =
    Boolean(inputPin) && matchStoredPin(inputPin, workerPinHash, staffFallback);

  if (staffMatch) {
    return {
      ok: true,
      role: "staff",
      clubId,
      unlockedByOwner: false,
    };
  }

  const updated = await recordStaffPinFailure(clubId);
  if (updated.locked) {
    return {
      ok: false,
      role: null,
      clubId,
      locked: true,
      staffLocked: true,
      remainingAttempts: 0,
      error:
        "Staff Vault locked after 10 wrong PIN attempts. Enter the 4-digit Owner PIN to unlock.",
    };
  }

  return {
    ok: false,
    role: null,
    clubId,
    staffLocked: false,
    remainingAttempts: updated.remainingAttempts,
    error: `Wrong PIN. ${updated.remainingAttempts} of 10 attempts remaining.`,
  };
}

export async function verifyClubStaffOrOwnerPin(
  req: NextRequest,
  clubId?: string | null,
  requireOwner = false
): Promise<{
  ok: boolean;
  role: "owner" | "staff" | null;
  clubId: string | null;
  locked?: boolean;
  staffLocked?: boolean;
  remainingAttempts?: number;
  retryAfterSec?: number;
  unlockedByOwner?: boolean;
  error?: string;
}> {
  const staffPin =
    req.headers.get("x-staff-pin") ?? req.nextUrl.searchParams.get("pin") ?? "";
  const ownerPin =
    req.headers.get("x-owner-pin") ??
    req.nextUrl.searchParams.get("ownerPin") ??
    "";
  const ownerToken = req.headers.get("x-owner-token") ?? "";

  const resolvedClubId =
    clubId ??
    req.headers.get("x-club-id") ??
    req.nextUrl.searchParams.get("clubId") ??
    null;

  if (ownerToken) {
    const tokenCheck = verifyOwnerSessionToken(ownerToken, resolvedClubId);
    if (tokenCheck.ok) {
      return {
        ok: true,
        role: "owner",
        clubId: tokenCheck.clubId ?? resolvedClubId,
      };
    }
  }

  const clientIp = getClientIp(req);
  const staffFallback = process.env.STAFF_PIN ?? "2728";
  const ownerFallback = process.env.OWNER_PIN ?? "9090";

  if (!requireOwner && resolvedClubId) {
    if (!staffPin) {
      return { ok: false, role: null, clubId: resolvedClubId };
    }
    const { data: club } = await supabaseAdmin
      .from("clubs")
      .select("id, worker_pin_hash, owner_pin_hash")
      .eq("id", resolvedClubId)
      .maybeSingle();

    if (club) {
      return verifyClubStaffPinWithLockout({
        clubId: club.id,
        inputPin: staffPin,
        workerPinHash: club.worker_pin_hash,
        ownerPinHash: club.owner_pin_hash,
        clientIp,
      });
    }
  }

  const scopeKey = `pin:${resolvedClubId || "default"}:${
    requireOwner ? "owner" : "staff"
  }:${clientIp}`;

  const rate = await checkAuthRateLimit(scopeKey);
  if (!rate.allowed) {
    return {
      ok: false,
      role: null,
      clubId: resolvedClubId,
      locked: true,
      retryAfterSec: rate.retryAfterSec,
      error: `Too many wrong PIN attempts. Try again in ${Math.ceil(
        rate.retryAfterSec / 60
      )} min.`,
    };
  }

  if ((requireOwner && !ownerPin) || (!requireOwner && !staffPin)) {
    return { ok: false, role: null, clubId: resolvedClubId };
  }

  if (resolvedClubId) {
    const { data: club } = await supabaseAdmin
      .from("clubs")
      .select("id, worker_pin_hash, owner_pin_hash")
      .eq("id", resolvedClubId)
      .maybeSingle();

    if (club) {
      const ownerMatch =
        Boolean(ownerPin) &&
        matchStoredPin(ownerPin, club.owner_pin_hash, ownerFallback);
      if (ownerMatch) {
        clearMemoryAuthFailures(scopeKey);
        return { ok: true, role: "owner", clubId: club.id };
      }
      await recordAuthFailure(scopeKey);
      return { ok: false, role: null, clubId: club.id };
    }
  }

  if (ownerPin && ownerPin === ownerFallback) {
    clearMemoryAuthFailures(scopeKey);
    return { ok: true, role: "owner", clubId: resolvedClubId };
  }
  if (!requireOwner && staffPin && staffPin === staffFallback) {
    clearMemoryAuthFailures(scopeKey);
    return { ok: true, role: "staff", clubId: resolvedClubId };
  }

  await recordAuthFailure(scopeKey);
  return { ok: false, role: null, clubId: resolvedClubId };
}
