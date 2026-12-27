import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  listAllClubsWithMeta,
  resolveClub,
} from "@/lib/club-config";
import {
  checkAuthRateLimit,
  clearMemoryAuthFailures,
  getClientIp,
  getPlatformSettings,
  recordAuthFailure,
  signOwnerSessionToken,
  verifyPassword,
} from "@/lib/security";
import { matchStoredPin } from "@/lib/staff-auth";

export async function GET() {
  try {
    const [clubsWithMeta, platform] = await Promise.all([
      listAllClubsWithMeta(),
      getPlatformSettings(),
    ]);

    return NextResponse.json({
      clubs: clubsWithMeta.map(({ club, meta }) => ({
        id: club.id,
        name: club.name,
        slug: meta.slug,
        planStatus: meta.subscription.planStatus,
      })),
      allowPublicSignup: platform.allowPublicSignup,
      requiresInviteCode: Boolean(platform.signupInviteCode),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load clubs" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: {
      mode?: unknown;
      identifier?: unknown;
      password?: unknown;
      clubKey?: unknown;
      pin?: unknown;
    };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const clientIp = getClientIp(req);
    const mode = body.mode === "staff" ? "staff" : "owner";

    if (mode === "staff") {
      const clubKey =
        typeof body.clubKey === "string" ? body.clubKey.trim() : "";
      const pin =
        typeof body.pin === "string" ? body.pin.replace(/\D/g, "") : "";
      if (!clubKey || pin.length !== 4) {
        return NextResponse.json(
          { error: "Select a club and enter a 4-digit Staff PIN" },
          { status: 400 }
        );
      }

      const club = await resolveClub(clubKey);
      if (!club) {
        return NextResponse.json({ error: "Club not found" }, { status: 404 });
      }

      const scopeKey = `pin:${club.id}:staff:${clientIp}`;
      const rate = await checkAuthRateLimit(scopeKey);
      if (!rate.allowed) {
        return NextResponse.json(
          {
            error: `Too many wrong PIN attempts. Try again in ${Math.ceil(
              rate.retryAfterSec / 60
            )} min.`,
          },
          { status: 429 }
        );
      }

      const staffFallback = process.env.STAFF_PIN ?? "2728";
      const ownerFallback = process.env.OWNER_PIN ?? "9090";
      const ok =
        matchStoredPin(pin, club.worker_pin_hash, staffFallback) ||
        matchStoredPin(pin, club.owner_pin_hash, ownerFallback);

      if (!ok) {
        await recordAuthFailure(scopeKey);
        return NextResponse.json(
          { error: "Wrong Staff PIN. Please try again." },
          { status: 401 }
        );
      }

      clearMemoryAuthFailures(scopeKey);
      const clubsWithMeta = await listAllClubsWithMeta();
      const matchedMeta = clubsWithMeta.find((c) => c.club.id === club.id);
      const slug = matchedMeta?.meta.slug ?? club.id;

      return NextResponse.json({
        role: "staff",
        club: {
          id: club.id,
          name: club.name,
          slug,
          subscription: matchedMeta?.meta.subscription,
        },
        route: `/c/${slug}/staff`,
      });
    }

    // Owner login (email/phone + password)
    const identifier =
      typeof body.identifier === "string"
        ? body.identifier.trim().toLowerCase()
        : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Enter your registered email/mobile and password" },
        { status: 400 }
      );
    }

    const normalizedDigits = identifier.replace(/\D/g, "");
    const scopeKey = `owner-login:${clientIp}:${identifier.slice(0, 48)}`;
    const rate = await checkAuthRateLimit(scopeKey);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed login attempts. Try again in ${Math.ceil(
            rate.retryAfterSec / 60
          )} min.`,
        },
        { status: 429 }
      );
    }

    const clubsWithMeta = await listAllClubsWithMeta();
    const candidates = clubsWithMeta.filter(({ meta }) => {
      const c = meta.ownerContact;
      if (!c) return false;
      const emailMatch = c.email && c.email.toLowerCase() === identifier;
      const phoneDigits = c.phone ? c.phone.replace(/\D/g, "") : "";
      const phoneMatch =
        normalizedDigits.length >= 10 &&
        phoneDigits &&
        (phoneDigits === normalizedDigits ||
          phoneDigits.endsWith(normalizedDigits) ||
          normalizedDigits.endsWith(phoneDigits));
      const slugMatch = meta.slug.toLowerCase() === identifier;
      return Boolean(emailMatch || phoneMatch || slugMatch);
    });

    if (candidates.length === 0) {
      await recordAuthFailure(scopeKey);
      return NextResponse.json(
        { error: "Invalid email/mobile or password" },
        { status: 401 }
      );
    }

    const verifiedClubs = candidates.filter(({ meta }) =>
      verifyPassword(password, meta.ownerContact?.passwordHash)
    );

    if (verifiedClubs.length === 0) {
      const hasAnyPassword = candidates.some(
        ({ meta }) => Boolean(meta.ownerContact?.passwordHash)
      );
      await recordAuthFailure(scopeKey);
      return NextResponse.json(
        {
          error: hasAnyPassword
            ? "Invalid email/mobile or password"
            : "No password is set on this club yet. Open your club link directly with your 4-digit Owner PIN or contact Admin.",
        },
        { status: 401 }
      );
    }

    clearMemoryAuthFailures(scopeKey);

    // Ensure session doesn't rely on unused import
    void supabaseAdmin;

    const payload = verifiedClubs.map(({ club, meta }) => ({
      id: club.id,
      name: club.name,
      slug: meta.slug,
      subscription: meta.subscription,
      ownerToken: signOwnerSessionToken(club.id),
      ownerRoute: `/c/${meta.slug}/owner`,
      staffRoute: `/c/${meta.slug}/staff`,
      qrRoute: `/c/${meta.slug}/qr`,
    }));

    return NextResponse.json({
      role: "owner",
      clubs: payload,
      route: payload[0]?.ownerRoute ?? "/owner",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
