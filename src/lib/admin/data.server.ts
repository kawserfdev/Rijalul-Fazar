import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getRequiredPublicSupabaseEnv } from "@/lib/env";
import { getSupabaseServiceRoleKey } from "@/lib/env.server";
import { shapeWallModeration, type WallModerationRow } from "./shaping";

/**
 * Privileged admin data access. Server-only; callers MUST verify the
 * Super Admin allowlist first (getAdminAuthState). Service-role key never
 * reaches the browser.
 */
export function createAdminClient() {
  const { supabaseUrl } = getRequiredPublicSupabaseEnv();
  return createClient(supabaseUrl, getSupabaseServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export interface PendingMosque {
  id: string;
  name_bn: string;
  district_code: string;
  upazila_code: string;
  area_label_bn: string | null;
  created_at: string;
  organizer_contact: string | null;
}

export interface AdminDashboardData {
  pendingMosques: PendingMosque[];
  wallRows: WallModerationRow[];
  childPledgeCount: number;
  stats: { totalPledges: number; todayCheckins: number; verifiedMosques: number };
}

function dhakaToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

export async function fetchAdminDashboard(): Promise<AdminDashboardData> {
  const client = createAdminClient();

  const [pending, wall, childCount, pledgeCount, checkinCount, mosqueCount] = await Promise.all([
    client
      .from("mosques")
      .select("id,name_bn,district_code,upazila_code,area_label_bn,created_at")
      .eq("verification_status", "pending")
      .order("created_at", { ascending: true })
      .limit(100),
    client
      .from("pledges")
      .select(
        "id,serial_number,display_label,participant_group,district_code,moderation_status,created_at"
      )
      .eq("is_public_wall_visible", true)
      .neq("participant_group", "child_with_guardian")
      .order("created_at", { ascending: false })
      .limit(100),
    client
      .from("pledges")
      .select("id", { count: "exact", head: true })
      .eq("participant_group", "child_with_guardian"),
    client.from("pledges").select("id", { count: "exact", head: true }),
    client
      .from("daily_checkins")
      .select("id", { count: "exact", head: true })
      .eq("prayer_date", dhakaToday())
      .eq("verification_type", "self_reported"),
    client
      .from("mosques")
      .select("id", { count: "exact", head: true })
      .eq("verification_status", "verified")
      .eq("is_active", true),
  ]);

  const pendingRows = pending.data ?? [];
  // Organizer contacts live in app_private (not API-exposed); read via
  // SECURITY DEFINER RPC. Degrades to null until migration is applied.
  const contacts = new Map<string, string>();
  if (pendingRows.length > 0) {
    const { data } = await client.rpc("admin_get_mosque_contacts", {
      p_mosque_ids: pendingRows.map((row) => row.id),
    });
    for (const row of (data ?? []) as { mosque_id: string; organizer_contact: string }[]) {
      contacts.set(row.mosque_id, row.organizer_contact);
    }
  }

  return {
    pendingMosques: pendingRows.map((row) => ({
      ...row,
      organizer_contact: contacts.get(row.id) ?? null,
    })),
    wallRows: shapeWallModeration((wall.data ?? []) as WallModerationRow[]),
    childPledgeCount: childCount.count ?? 0,
    stats: {
      totalPledges: pledgeCount.count ?? 0,
      todayCheckins: checkinCount.count ?? 0,
      verifiedMosques: mosqueCount.count ?? 0,
    },
  };
}

/** Audit write; graceful no-op until audit migration is applied. */
export async function writeAuditLog(
  actorEmail: string,
  action: string,
  entity: string,
  entityId: string
): Promise<void> {
  try {
    const client = createAdminClient();
    await client.rpc("admin_write_audit_log", {
      p_actor_email: actorEmail,
      p_action: action,
      p_entity: entity,
      p_entity_id: entityId,
    });
  } catch {
    // Audit table/RPC not applied yet — moderation still proceeds.
  }
}

export async function approveMosque(id: string): Promise<boolean> {
  const client = createAdminClient();
  const { error } = await client
    .from("mosques")
    .update({
      verification_status: "verified",
      verified_at: new Date().toISOString(),
      is_active: true,
    })
    .eq("id", id)
    .eq("verification_status", "pending");
  return !error;
}

export async function rejectMosque(id: string): Promise<boolean> {
  const client = createAdminClient();
  const { error } = await client
    .from("mosques")
    .update({ verification_status: "unverified", verified_at: null, is_active: false })
    .eq("id", id)
    .eq("verification_status", "pending");
  return !error;
}

export async function setPledgeModeration(
  id: string,
  status: "visible" | "hidden"
): Promise<boolean> {
  const client = createAdminClient();
  const { error } = await client
    .from("pledges")
    .update({ moderation_status: status })
    .eq("id", id)
    .neq("participant_group", "child_with_guardian");
  return !error;
}
