import { supabaseAdmin } from "@/lib/supabase-admin";
import { DEFAULT_PRICING_RULES, type PricingRules } from "@/lib/billing";

export type PlanStatus = "trial" | "active" | "expired" | "suspended";

export type ClubSubscription = {
  planStatus: PlanStatus;
  trialEndsAt: string;
  daysLeft: number;
  isActiveOrTrial: boolean;
};

export type ClubOwnerContact = {
  ownerName?: string;
  email?: string;
  phone?: string;
  passwordHash?: string;
};

export type ClubMetaConfig = {
  slug: string;
  pricing: PricingRules;
  tablePricing: Record<string, Partial<PricingRules>>;
  subscription: ClubSubscription;
  ownerContact?: ClubOwnerContact;
};

export function slugifyClubName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "snooker-club"
  );
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveClub(clubKey?: string | null): Promise<{
  id: string;
  name: string;
  upi_id: string;
  worker_pin_hash?: string | null;
  owner_pin_hash?: string | null;
  created_at: string;
} | null> {
  const { data: clubs } = await supabaseAdmin
    .from("clubs")
    .select("id, name, upi_id, worker_pin_hash, owner_pin_hash, created_at")
    .order("created_at", { ascending: true });

  if (!clubs || clubs.length === 0) return null;
  if (!clubKey) return clubs[0];

  if (UUID_REGEX.test(clubKey)) {
    return clubs.find((c) => c.id === clubKey) ?? null;
  }

  const normalized = clubKey.trim().toLowerCase();
  const normalizedSlug = slugifyClubName(clubKey);

  // Check explicit slug registrations in audit_logs first
  const { data: slugLogs } = await supabaseAdmin
    .from("audit_logs")
    .select("reason, created_at")
    .eq("action", "club_config_updated")
    .order("created_at", { ascending: false })
    .limit(100);

  for (const log of slugLogs ?? []) {
    if (!log.reason) continue;
    try {
      const parsed = JSON.parse(log.reason) as {
        clubId?: string;
        slug?: string;
      };
      if (parsed.slug?.toLowerCase() === normalized && parsed.clubId) {
        const match = clubs.find((c) => c.id === parsed.clubId);
        if (match) return match;
      }
    } catch {
      // ignore malformed log
    }
  }

  // Fallback: exact club name or slugified name match
  return (
    clubs.find((c) => c.name.trim().toLowerCase() === normalized) ??
    clubs.find((c) => slugifyClubName(c.name) === normalizedSlug) ??
    null
  );
}

export async function getClubMetaConfig(
  clubId: string,
  clubName: string,
  clubCreatedAt: string
): Promise<ClubMetaConfig> {
  const defaultTrialEnd = new Date(
    new Date(clubCreatedAt).getTime() + 7 * 24 * 60 * 60 * 1000
  );

  const result: ClubMetaConfig = {
    slug: slugifyClubName(clubName),
    pricing: { ...DEFAULT_PRICING_RULES },
    tablePricing: {},
    subscription: {
      planStatus: "trial",
      trialEndsAt: defaultTrialEnd.toISOString(),
      daysLeft: Math.max(
        0,
        Math.ceil((defaultTrialEnd.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
      ),
      isActiveOrTrial: true,
    },
  };

  const { data: configLogs } = await supabaseAdmin
    .from("audit_logs")
    .select("action, reason, created_at")
    .in("action", [
      "club_config_updated",
      "pricing_rules_updated",
      "club_subscription_updated",
    ])
    .order("created_at", { ascending: true })
    .limit(200);

  let customTrialEndIso: string | null = null;
  let explicitStatus: PlanStatus | null = null;

  for (const log of configLogs ?? []) {
    if (!log.reason) continue;
    try {
      const payload = JSON.parse(log.reason) as {
        clubId?: string;
        slug?: string;
        tableId?: string;
        pricing?: Partial<PricingRules>;
        planStatus?: PlanStatus;
        trialEndsAt?: string;
        ownerName?: string;
        email?: string;
        phone?: string;
        passwordHash?: string;
      };
      if (payload.clubId !== clubId) continue;

      if (payload.slug) result.slug = payload.slug;

      if (
        payload.ownerName ||
        payload.email ||
        payload.phone ||
        payload.passwordHash
      ) {
        result.ownerContact = {
          ...(result.ownerContact ?? {}),
          ...(payload.ownerName ? { ownerName: payload.ownerName } : {}),
          ...(payload.email ? { email: payload.email } : {}),
          ...(payload.phone ? { phone: payload.phone } : {}),
          ...(payload.passwordHash ? { passwordHash: payload.passwordHash } : {}),
        };
      }

      if (payload.pricing) {
        if (payload.tableId) {
          result.tablePricing[payload.tableId] = {
            ...(result.tablePricing[payload.tableId] ?? {}),
            ...payload.pricing,
          };
        } else {
          result.pricing = { ...result.pricing, ...payload.pricing };
        }
      }

      if (payload.planStatus) explicitStatus = payload.planStatus;
      if (payload.trialEndsAt) customTrialEndIso = payload.trialEndsAt;
    } catch {
      // ignore non-JSON log
    }
  }

  const trialEndMs = customTrialEndIso
    ? new Date(customTrialEndIso).getTime()
    : defaultTrialEnd.getTime();
  const daysLeft = Math.max(
    0,
    Math.ceil((trialEndMs - Date.now()) / (24 * 60 * 60 * 1000))
  );

  let resolvedStatus: PlanStatus = explicitStatus ?? "trial";
  if (resolvedStatus === "trial" && Date.now() > trialEndMs) {
    resolvedStatus = "expired";
  }

  result.subscription = {
    planStatus: resolvedStatus,
    trialEndsAt: new Date(trialEndMs).toISOString(),
    daysLeft,
    isActiveOrTrial: resolvedStatus === "active" || resolvedStatus === "trial",
  };

  return result;
}

export function getEffectiveTablePricing(
  config: ClubMetaConfig,
  tableId: string
): PricingRules {
  return {
    ...config.pricing,
    ...(config.tablePricing[tableId] ?? {}),
  };
}

export async function listAllClubsWithMeta() {
  const { data: clubs } = await supabaseAdmin
    .from("clubs")
    .select("id, name, upi_id, worker_pin_hash, owner_pin_hash, created_at")
    .order("created_at", { ascending: true });

  const list = clubs ?? [];
  const enriched = await Promise.all(
    list.map(async (club) => {
      const meta = await getClubMetaConfig(
        club.id,
        club.name,
        club.created_at
      );
      return { club, meta };
    })
  );
  return enriched;
}
