import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getRequiredPublicSupabaseEnv } from "@/lib/env";
import { getSupabaseServiceRoleKey } from "@/lib/env.server";
import { shapeSevenDayCheckins, sevenDayStartIso, type SevenDayPoint } from "@/lib/dashboard-chart";
import { shapeVerifiedAttendance, type VerifiedAttendanceRow } from "@/lib/dashboard-functionality";
import {
  shapeDistrictStats,
  shapeWallModeration,
  slugifyMosque,
  type DistrictStat,
  type WallModerationRow,
} from "./shaping";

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

export interface AdminMosque {
  id: string;
  slug: string;
  name_bn: string;
  district_code: string;
  upazila_code: string;
  area_label_bn: string | null;
  verification_status: string;
  is_active: boolean;
  fajr_jamaat_time: string | null;
}
export interface AuditEntry {
  actor_email: string;
  action: string;
  entity: string;
  entity_id: string;
  created_at: string;
}
export interface AdminDashboardData {
  pendingMosques: PendingMosque[];
  allMosques: AdminMosque[];
  districtStats: DistrictStat[];
  auditLog: AuditEntry[];
  wallRows: WallModerationRow[];
  childPledgeCount: number;
  /** Mosque-admin confirmed verified attendance today; null = migration pending. Separate metric, never merged with self-reported. */
  todayVerifiedAttendance: number | null;
  /** Last 7 days aggregate check-ins; self-reported/verified separate, small counts suppressed. */
  sevenDay: SevenDayPoint[];
  stats: {
    totalPledges: number;
    todayCheckins: number;
    verifiedMosques: number;
    pendingMosques: number;
  };
}

function dhakaToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

export async function fetchAdminDashboard(): Promise<AdminDashboardData> {
  const client = createAdminClient();

  const [
    pending,
    wall,
    childCount,
    pledgeCount,
    checkinCount,
    mosqueCount,
    pendingCount,
    districtPledges,
    districtCheckins,
    sevenDayRows,
  ] = await Promise.all([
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
    client
      .from("mosques")
      .select("id", { count: "exact", head: true })
      .eq("verification_status", "pending"),
    client
      .from("pledges")
      .select("district_code")
      .neq("participant_group", "child_with_guardian")
      .limit(10000),
    client
      .from("district_daily_stats")
      .select("district_code,self_reported_count")
      .eq("prayer_date", dhakaToday()),
    client
      .from("daily_checkins")
      .select("prayer_date,verification_type")
      .gte("prayer_date", sevenDayStartIso(dhakaToday()))
      .lte("prayer_date", dhakaToday())
      .limit(20000),
  ]);
  // Verified attendance (separate metric). Error = migration pending:
  // summary totals stay null so the UI says so instead of showing 0.
  const verifiedResult = await client
    .from("verified_attendance_records")
    .select(
      "mosque_id,prayer_date,teen_count,youth_count,adult_count,guardian_count,child_with_guardian_count"
    )
    .gte("prayer_date", sevenDayStartIso(dhakaToday()))
    .lte("prayer_date", dhakaToday())
    .limit(20000);
  const verified = shapeVerifiedAttendance(
    verifiedResult.error ? null : ((verifiedResult.data ?? []) as VerifiedAttendanceRow[]),
    dhakaToday()
  );
  // All mosques; fajr_jamaat_time may not exist until migration applied.
  let allMosques: AdminMosque[] = [];
  {
    const withTime = await client
      .from("mosques")
      .select(
        "id,slug,name_bn,district_code,upazila_code,area_label_bn,verification_status,is_active,fajr_jamaat_time"
      )
      .order("created_at", { ascending: true })
      .limit(500);
    if (!withTime.error) {
      allMosques = (withTime.data ?? []) as AdminMosque[];
    } else {
      const basic = await client
        .from("mosques")
        .select(
          "id,slug,name_bn,district_code,upazila_code,area_label_bn,verification_status,is_active"
        )
        .order("created_at", { ascending: true })
        .limit(500);
      allMosques = ((basic.data ?? []) as Omit<AdminMosque, "fajr_jamaat_time">[]).map((row) => ({
        ...row,
        fajr_jamaat_time: null,
      }));
    }
  }
  let auditLog: AuditEntry[] = [];
  {
    const { data } = await client.rpc("admin_list_audit_log", { p_limit: 50 });
    auditLog = (data ?? []) as AuditEntry[];
  }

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
    allMosques,
    districtStats: shapeDistrictStats(
      (districtPledges.data ?? []) as { district_code: string }[],
      (districtCheckins.data ?? []) as { district_code: string; self_reported_count: number }[]
    ),
    auditLog,
    pendingMosques: pendingRows.map((row) => ({
      ...row,
      organizer_contact: contacts.get(row.id) ?? null,
    })),
    wallRows: shapeWallModeration((wall.data ?? []) as WallModerationRow[]),
    sevenDay: shapeSevenDayCheckins(
      (sevenDayRows.data ?? []) as { prayer_date: string; verification_type: string }[],
      dhakaToday(),
      verified.dailyTotals
    ),
    todayVerifiedAttendance: verified.todayTotal,
    childPledgeCount: childCount.count ?? 0,
    stats: {
      totalPledges: pledgeCount.count ?? 0,
      todayCheckins: checkinCount.count ?? 0,
      verifiedMosques: mosqueCount.count ?? 0,
      pendingMosques: pendingCount.count ?? 0,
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

export async function updateMosqueDetails(
  id: string,
  nameBn: string,
  areaLabelBn: string,
  jamaatTime: string
): Promise<boolean> {
  const client = createAdminClient();
  const base = { name_bn: nameBn, area_label_bn: areaLabelBn || null };
  const { error } = await client
    .from("mosques")
    .update({ ...base, fajr_jamaat_time: jamaatTime || null })
    .eq("id", id);
  if (!error) return true;
  // Column may not exist until migration applied; save the rest honestly.
  const retry = await client.from("mosques").update(base).eq("id", id);
  return !retry.error;
}

export async function setMosqueActive(id: string, active: boolean): Promise<boolean> {
  const client = createAdminClient();
  const { error } = await client.from("mosques").update({ is_active: active }).eq("id", id);
  return !error;
}

export interface NewMosqueInput {
  nameBn: string;
  nameEn: string;
  districtCode: string;
  upazilaCode: string;
  areaLabelBn: string;
  verified: boolean;
}

export async function createMosqueManually(input: NewMosqueInput): Promise<string | null> {
  const client = createAdminClient();
  const slug = slugifyMosque(input.nameEn || input.districtCode, input.districtCode);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = attempt === 0 ? slug : `${slug}-${attempt + 1}`;
    const { data, error } = await client
      .from("mosques")
      .insert({
        slug: candidate,
        name_bn: input.nameBn,
        name_en: input.nameEn || null,
        district_code: input.districtCode,
        upazila_code: input.upazilaCode,
        area_label_bn: input.areaLabelBn || null,
        verification_status: input.verified ? "verified" : "pending",
        verified_at: input.verified ? new Date().toISOString() : null,
        is_active: input.verified,
      })
      .select("id")
      .single();
    if (!error && data) return (data as { id: string }).id;
    if (error && !/duplicate|unique/i.test(error.message)) return null;
  }
  return null;
}
