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

type ConfigLogRow = {
  action: string;
  reason: string | null;
  created_at: string;
};

type ParsedConfigPayload = {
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

function escapeLikePattern(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}

function buildSubscription(
  clubCreatedAt: string,
  explicitStatus: PlanStatus | null,
  customTrialEndIso: string | null
): ClubSubscription {
  const defaultTrialEnd = new Date(
    new Date(clubCreatedAt).getTime() + 7 * 24 * 60 * 60 * 1000
  );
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

  return {
    planStatus: resolvedStatus,
    trialEndsAt: new Date(trialEndMs).toISOString(),
    daysLeft,
    isActiveOrTrial: resolvedStatus === "active" || resolvedStatus === "trial",
  };
}

/**
 * Fetches all matching metadata config rows from audit_logs without hitting
 * arbitrary `.limit(50)/.limit(200)` truncation ceilings.
 */
async function fetchPaginatedConfigLogs({
  actions,
  reasonIncludes,
}: {
  actions: string[];
  reasonIncludes?: string;
}): Promise<ConfigLogRow[]> {
  const batchSize = 500;
  const rows: ConfigLogRow[] = [];
  let offset = 0;

  while (true) {
    let query = supabaseAdmin
      .from("audit_logs")
      .select("action, reason, created_at")
      .in("action", actions)
      .order("created_at", { ascending: true })
      .range(offset, offset + batchSize - 1);

    if (reasonIncludes) {
      query = query.ilike("reason", `%${escapeLikePattern(reasonIncludes)}%`);
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) break;

    rows.push(...data);
    if (data.length < batchSize) break;
    offset += batchSize;
  }

  return rows;
}

function reduceLogsIntoClubMeta(
  clubId: string,
  clubName: string,
  clubCreatedAt: string,
  logs: ConfigLogRow[]
): ClubMetaConfig {
  const result: ClubMetaConfig = {
    slug: slugifyClubName(clubName),
    pricing: { ...DEFAULT_PRICING_RULES },
    tablePricing: {},
    subscription: buildSubscription(clubCreatedAt, null, null),
  };

  let customTrialEndIso: string | null = null;
  let explicitStatus: PlanStatus | null = null;

  for (const log of logs) {
    if (!log.reason) continue;
    try {
      const payload = JSON.parse(log.reason) as ParsedConfigPayload;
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

  result.subscription = buildSubscription(
    clubCreatedAt,
    explicitStatus,
    customTrialEndIso
  );
  return result;
}

async function tryReadClubConfigRow(clubId: string): Promise<{
  supported: boolean;
  meta: ClubMetaConfig | null;
}> {
  const { data, error } = await supabaseAdmin
    .from("club_configs")
    .select("*")
    .eq("club_id", clubId)
    .maybeSingle();

  if (error) {
    return { supported: false, meta: null };
  }
  if (!data) {
    return { supported: true, meta: null };
  }

  return {
    supported: true,
    meta: {
      slug: String(data.slug),
      pricing: { ...DEFAULT_PRICING_RULES, ...(data.pricing_rules ?? {}) },
      tablePricing: (data.table_pricing as Record<string, Partial<PricingRules>>) ?? {},
      subscription: buildSubscription(
        String(data.trial_ends_at || new Date().toISOString()),
        (data.plan_status as PlanStatus) || "trial",
        data.trial_ends_at ? String(data.trial_ends_at) : null
      ),
      ownerContact: {
        ...(data.owner_name ? { ownerName: String(data.owner_name) } : {}),
        ...(data.owner_email ? { email: String(data.owner_email) } : {}),
        ...(data.owner_phone ? { phone: String(data.owner_phone) } : {}),
        ...(data.password_hash ? { passwordHash: String(data.password_hash) } : {}),
      },
    },
  };
}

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

  // 1) Check dedicated club_configs table first if migrated
  const { data: cfgMatch, error: cfgErr } = await supabaseAdmin
    .from("club_configs")
    .select("club_id")
    .ilike("slug", normalizedSlug)
    .maybeSingle();

  if (!cfgErr && cfgMatch?.club_id) {
    const match = clubs.find((c) => c.id === cfgMatch.club_id);
    if (match) return match;
  }

  // 2) Server-filtered paginated lookup in audit_logs (never drops older clubs past limit(100))
  const targetedLogs = await fetchPaginatedConfigLogs({
    actions: ["club_config_updated"],
    reasonIncludes: normalizedSlug,
  });

  for (let i = targetedLogs.length - 1; i >= 0; i -= 1) {
    const log = targetedLogs[i];
    if (!log.reason) continue;
    try {
      const parsed = JSON.parse(log.reason) as { clubId?: string; slug?: string };
      if (
        (parsed.slug?.toLowerCase() === normalized ||
          parsed.slug?.toLowerCase() === normalizedSlug) &&
        parsed.clubId
      ) {
        const match = clubs.find((c) => c.id === parsed.clubId);
        if (match) return match;
      }
    } catch {
      // ignore malformed log
    }
  }

  // 3) Fallback: exact club name or slugified name match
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
  // Check dedicated table first if present
  const tableRead = await tryReadClubConfigRow(clubId);
  if (tableRead.supported && tableRead.meta) {
    return tableRead.meta;
  }

  // Server-filtered by clubId + full pagination so config history never falls past a row limit
  const clubLogs = await fetchPaginatedConfigLogs({
    actions: [
      "club_config_updated",
      "pricing_rules_updated",
      "club_subscription_updated",
    ],
    reasonIncludes: clubId,
  });

  const meta = reduceLogsIntoClubMeta(clubId, clubName, clubCreatedAt, clubLogs);

  // Backfill dedicated club_configs table opportunistically when migrated
  if (tableRead.supported && !tableRead.meta) {
    void supabaseAdmin
      .from("club_configs")
      .upsert(
        {
          club_id: clubId,
          slug: meta.slug,
          owner_name: meta.ownerContact?.ownerName ?? null,
          owner_email: meta.ownerContact?.email ?? null,
          owner_phone: meta.ownerContact?.phone ?? null,
          password_hash: meta.ownerContact?.passwordHash ?? null,
          plan_status: meta.subscription.planStatus,
          trial_ends_at: meta.subscription.trialEndsAt,
          pricing_rules: meta.pricing,
          table_pricing: meta.tablePricing,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "club_id" }
      );
  }

  return meta;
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
  if (list.length === 0) return [];

  // Prefer single query against dedicated club_configs table when migrated
  const { data: cfgRows, error: cfgErr } = await supabaseAdmin
    .from("club_configs")
    .select("*");

  if (!cfgErr && cfgRows && cfgRows.length > 0) {
    const cfgMap = new Map(cfgRows.map((row) => [String(row.club_id), row]));
    const missingAny = list.some((c) => !cfgMap.has(c.id));
    if (!missingAny) {
      return list.map((club) => {
        const row = cfgMap.get(club.id)!;
        const meta: ClubMetaConfig = {
          slug: String(row.slug),
          pricing: { ...DEFAULT_PRICING_RULES, ...(row.pricing_rules ?? {}) },
          tablePricing:
            (row.table_pricing as Record<string, Partial<PricingRules>>) ?? {},
          subscription: buildSubscription(
            club.created_at,
            (row.plan_status as PlanStatus) || "trial",
            row.trial_ends_at ? String(row.trial_ends_at) : null
          ),
          ownerContact: {
            ...(row.owner_name ? { ownerName: String(row.owner_name) } : {}),
            ...(row.owner_email ? { email: String(row.owner_email) } : {}),
            ...(row.owner_phone ? { phone: String(row.owner_phone) } : {}),
            ...(row.password_hash
              ? { passwordHash: String(row.password_hash) }
              : {}),
          },
        };
        return { club, meta };
      });
    }
  }

  // Fallback: ONE paginated fetch across config actions grouped in memory (eliminates N+1 queries and limit cutoffs)
  const allLogs = await fetchPaginatedConfigLogs({
    actions: [
      "club_config_updated",
      "pricing_rules_updated",
      "club_subscription_updated",
    ],
  });

  const logsByClub = new Map<string, ConfigLogRow[]>();
  for (const log of allLogs) {
    if (!log.reason) continue;
    try {
      const parsed = JSON.parse(log.reason) as { clubId?: string };
      if (!parsed.clubId) continue;
      const bucket = logsByClub.get(parsed.clubId) ?? [];
      bucket.push(log);
      logsByClub.set(parsed.clubId, bucket);
    } catch {
      // ignore malformed log
    }
  }

  return list.map((club) => ({
    club,
    meta: reduceLogsIntoClubMeta(
      club.id,
      club.name,
      club.created_at,
      logsByClub.get(club.id) ?? []
    ),
  }));
}
