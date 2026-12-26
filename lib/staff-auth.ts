import crypto from "crypto";
import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export function hashPin(pin: string): string {
  return `sha256:${crypto.createHash("sha256").update(pin).digest("hex")}`;
}

export function matchStoredPin(inputPin: string, storedHashOrPin: string | null | undefined, envFallback: string): boolean {
  if (!inputPin) return false;
  if (storedHashOrPin && storedHashOrPin.startsWith("sha256:")) {
    return hashPin(inputPin) === storedHashOrPin;
  }
  // Legacy seed clubs ("1234" / "9999") also respect envFallback ("2728" / "9090")
  if (storedHashOrPin === "1234" || storedHashOrPin === "9999" || !storedHashOrPin) {
    return inputPin === envFallback;
  }
  return inputPin === storedHashOrPin || inputPin === envFallback;
}

export function verifyStaffPin(req: NextRequest): boolean {
  const pin = req.headers.get("x-staff-pin") ?? req.nextUrl.searchParams.get("pin");
  const expectedPin = process.env.STAFF_PIN ?? "2728";
  return Boolean(pin && pin === expectedPin);
}

export function verifyOwnerPin(req: NextRequest): boolean {
  const pin = req.headers.get("x-owner-pin") ?? req.nextUrl.searchParams.get("pin");
  const expectedPin = process.env.OWNER_PIN ?? "9090";
  return Boolean(pin && pin === expectedPin);
}

export async function verifyClubStaffOrOwnerPin(
  req: NextRequest,
  clubId?: string | null,
  requireOwner = false
): Promise<{ ok: boolean; role: "owner" | "staff" | null; clubId: string | null }> {
  const staffPin =
    req.headers.get("x-staff-pin") ?? req.nextUrl.searchParams.get("pin") ?? "";
  const ownerPin =
    req.headers.get("x-owner-pin") ?? req.nextUrl.searchParams.get("ownerPin") ?? "";

  const resolvedClubId =
    clubId ??
    req.headers.get("x-club-id") ??
    req.nextUrl.searchParams.get("clubId") ??
    null;

  const staffFallback = process.env.STAFF_PIN ?? "2728";
  const ownerFallback = process.env.OWNER_PIN ?? "9090";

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
        return { ok: true, role: "owner", clubId: club.id };
      }
      if (requireOwner) {
        // Also allow if owner passed staff header? No, require owner pin
        return { ok: false, role: null, clubId: club.id };
      }
      const staffMatch =
        Boolean(staffPin) &&
        (matchStoredPin(staffPin, club.worker_pin_hash, staffFallback) ||
          matchStoredPin(staffPin, club.owner_pin_hash, ownerFallback));
      if (staffMatch) {
        return { ok: true, role: "staff", clubId: club.id };
      }
      return { ok: false, role: null, clubId: club.id };
    }
  }

  if (ownerPin && ownerPin === ownerFallback) {
    return { ok: true, role: "owner", clubId: resolvedClubId };
  }
  if (!requireOwner && staffPin && staffPin === staffFallback) {
    return { ok: true, role: "staff", clubId: resolvedClubId };
  }
  return { ok: false, role: null, clubId: resolvedClubId };
}
