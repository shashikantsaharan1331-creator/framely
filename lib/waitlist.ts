import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logAuditEvent } from "@/lib/audit";

export type WaitlistStatus = "waiting" | "notified" | "seated" | "removed";

export type WaitlistEntry = {
  id: string;
  clubId: string;
  playerName: string;
  playerPhone: string | null;
  playerCount: number;
  notes: string | null;
  status: WaitlistStatus;
  notifiedAt: string | null;
  createdAt: string;
};

function escapeLikePattern(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}

async function listViaAuditLogs(clubId: string): Promise<WaitlistEntry[]> {
  const { data: logs } = await supabaseAdmin
    .from("audit_logs")
    .select("reason, created_at")
    .eq("action", "waitlist_updated")
    .ilike("reason", `%${escapeLikePattern(clubId)}%`)
    .order("created_at", { ascending: true })
    .limit(500);

  const map = new Map<string, WaitlistEntry>();
  for (const log of logs ?? []) {
    if (!log.reason) continue;
    try {
      const parsed = JSON.parse(log.reason) as Partial<WaitlistEntry>;
      if (parsed.clubId !== clubId || !parsed.id || !parsed.playerName) continue;
      map.set(parsed.id, {
        id: parsed.id,
        clubId,
        playerName: parsed.playerName,
        playerPhone: parsed.playerPhone ?? null,
        playerCount: Number(parsed.playerCount ?? 2),
        notes: parsed.notes ?? null,
        status: (parsed.status as WaitlistStatus) ?? "waiting",
        notifiedAt: parsed.notifiedAt ?? null,
        createdAt: parsed.createdAt ?? log.created_at,
      });
    } catch {
      // ignore malformed log
    }
  }

  return Array.from(map.values())
    .filter((entry) => entry.status === "waiting" || entry.status === "notified")
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
}

export async function listClubWaitlist(clubId: string): Promise<WaitlistEntry[]> {
  const { data, error } = await supabaseAdmin
    .from("waitlist_entries")
    .select("*")
    .eq("club_id", clubId)
    .in("status", ["waiting", "notified"])
    .order("created_at", { ascending: true });

  if (!error && data) {
    return data.map((row) => ({
      id: String(row.id),
      clubId: String(row.club_id),
      playerName: String(row.player_name),
      playerPhone: row.player_phone ? String(row.player_phone) : null,
      playerCount: Number(row.player_count ?? 2),
      notes: row.notes ? String(row.notes) : null,
      status: (row.status as WaitlistStatus) ?? "waiting",
      notifiedAt: row.notified_at ? String(row.notified_at) : null,
      createdAt: String(row.created_at),
    }));
  }

  return listViaAuditLogs(clubId);
}

export async function addClubWaitlistEntry({
  clubId,
  playerName,
  playerPhone,
  playerCount,
  notes,
}: {
  clubId: string;
  playerName: string;
  playerPhone?: string | null;
  playerCount?: number;
  notes?: string | null;
}): Promise<WaitlistEntry> {
  const entry: WaitlistEntry = {
    id: crypto.randomUUID(),
    clubId,
    playerName,
    playerPhone: playerPhone || null,
    playerCount: Math.max(1, Math.min(8, Math.round(playerCount ?? 2))),
    notes: notes || null,
    status: "waiting",
    notifiedAt: null,
    createdAt: new Date().toISOString(),
  };

  const { error } = await supabaseAdmin.from("waitlist_entries").insert({
    id: entry.id,
    club_id: clubId,
    player_name: entry.playerName,
    player_phone: entry.playerPhone,
    player_count: entry.playerCount,
    notes: entry.notes,
    status: entry.status,
    created_at: entry.createdAt,
  });

  if (error) {
    await logAuditEvent({
      sessionId: null,
      action: "waitlist_updated",
      reason: JSON.stringify(entry),
    });
  }

  return entry;
}

export async function updateClubWaitlistStatus({
  clubId,
  entryId,
  status,
}: {
  clubId: string;
  entryId: string;
  status: WaitlistStatus;
}): Promise<WaitlistEntry | null> {
  const notifiedAt =
    status === "notified" ? new Date().toISOString() : undefined;

  const { data, error } = await supabaseAdmin
    .from("waitlist_entries")
    .update({
      status,
      ...(notifiedAt ? { notified_at: notifiedAt } : {}),
    })
    .eq("id", entryId)
    .eq("club_id", clubId)
    .select("*")
    .maybeSingle();

  if (!error && data) {
    return {
      id: String(data.id),
      clubId: String(data.club_id),
      playerName: String(data.player_name),
      playerPhone: data.player_phone ? String(data.player_phone) : null,
      playerCount: Number(data.player_count ?? 2),
      notes: data.notes ? String(data.notes) : null,
      status: data.status as WaitlistStatus,
      notifiedAt: data.notified_at ? String(data.notified_at) : null,
      createdAt: String(data.created_at),
    };
  }

  const existing = (await listViaAuditLogs(clubId)).find(
    (item) => item.id === entryId
  );
  if (!existing) return null;

  const updated: WaitlistEntry = {
    ...existing,
    status,
    notifiedAt: notifiedAt ?? existing.notifiedAt,
  };

  await logAuditEvent({
    sessionId: null,
    action: "waitlist_updated",
    reason: JSON.stringify(updated),
  });

  return updated;
}
