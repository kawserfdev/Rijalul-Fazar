import "server-only";
import { createAdminClient } from "@/lib/admin/data.server";
import {
  shapeParticipantGroups,
  shapeSevenDayCheckins,
  sevenDayStartIso,
  type ParticipantGroupAggregate,
  type SevenDayPoint,
} from "@/lib/dashboard-chart";
import { shapeVerifiedAttendance, type VerifiedAttendanceRow } from "@/lib/dashboard-functionality";
import {
  canAccessMosque,
  isValidInviteEmail,
  normalizeEmail,
  type MosqueAggregateStats,
} from "./access";

/**
 * Mosque Admin data access. Server-only, service-role. Callers MUST verify
 * authorization first: Super Admin allowlist for invite management, or
 * mosque-admin membership (own mosques only) for dashboard data. All
 * stats are aggregate counts; child pledges are never individual rows.
 */

export interface MosqueAdminRow {
  mosque_id: string;
  email: string;
  invited_by: string;
  created_at: string;
}

export interface OwnMosque {
  id: string;
  slug: string;
  name_bn: string;
  district_code: string;
  upazila_code: string;
  area_label_bn: string | null;
  verification_status: string;
  is_active: boolean;
  fajr_jamaat_time: string | null;
  stats: MosqueAggregateStats;
  /** Last 7 days aggregate check-ins for this mosque; small counts suppressed. */
  sevenDay: SevenDayPoint[];
  /** Aggregate pledge counts by group; child pledges aggregate-only. */
  participantGroups: ParticipantGroupAggregate[];
  /** Mosque-admin confirmed verified attendance today; null = migration pending. Separate from self-reported. */
  todayVerifiedAttendance: number | null;
}

function dhakaToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

/** Mosque ids an email administers. Empty until migration is applied. */
export async function fetchMosqueIdsForEmail(email: string): Promise<string[]> {
  try {
    const client = createAdminClient();
    const { data, error } = await client.rpc("mosque_admin_mosque_ids", {
      p_email: normalizeEmail(email),
    });
    if (error || !data) {
      return [];
    }
    return (data as { mosque_id: string }[]).map((row) => row.mosque_id);
  } catch {
    return [];
  }
}

/** Admin grants for given mosques (Super Admin view). */
export async function fetchMosqueAdmins(mosqueIds: string[]): Promise<MosqueAdminRow[]> {
  if (mosqueIds.length === 0) {
    return [];
  }
  try {
    const client = createAdminClient();
    const { data, error } = await client.rpc("admin_list_mosque_admins", {
      p_mosque_ids: mosqueIds,
    });
    if (error || !data) {
      return [];
    }
    return data as MosqueAdminRow[];
  } catch {
    return [];
  }
}

export async function addMosqueAdmin(
  mosqueId: string,
  email: string,
  invitedBy: string
): Promise<boolean> {
  if (!isValidInviteEmail(email)) {
    return false;
  }
  try {
    const client = createAdminClient();
    const { data, error } = await client.rpc("admin_add_mosque_admin", {
      p_mosque_id: mosqueId,
      p_email: normalizeEmail(email),
      p_invited_by: normalizeEmail(invitedBy),
    });
    return !error && data === true;
  } catch {
    return false;
  }
}

export async function removeMosqueAdmin(mosqueId: string, email: string): Promise<boolean> {
  try {
    const client = createAdminClient();
    const { data, error } = await client.rpc("admin_remove_mosque_admin", {
      p_mosque_id: mosqueId,
      p_email: normalizeEmail(email),
    });
    return !error && data === true;
  } catch {
    return false;
  }
}

export interface VerifiedMosque {
  id: string;
  name_bn: string;
  area_label_bn: string | null;
  district_code: string;
  upazila_code: string;
  admins: MosqueAdminRow[];
}

/** Verified mosques with their admin grants (Super Admin invite section). */
export async function fetchVerifiedMosquesWithAdmins(): Promise<VerifiedMosque[]> {
  const client = createAdminClient();
  const { data } = await client
    .from("mosques")
    .select("id,name_bn,area_label_bn,district_code,upazila_code")
    .eq("verification_status", "verified")
    .eq("is_active", true)
    .order("name_bn", { ascending: true })
    .limit(200);
  const mosques = (data ?? []) as Omit<VerifiedMosque, "admins">[];
  const grants = await fetchMosqueAdmins(mosques.map((mosque) => mosque.id));
  return mosques.map((mosque) => ({
    ...mosque,
    admins: grants.filter((grant) => grant.mosque_id === mosque.id),
  }));
}

/**
 * Dashboard data for the caller's own mosques only. `allowedMosqueIds`
 * comes from membership (or all verified ids for Super Admin); rows
 * outside that list are never fetched.
 */
export async function fetchOwnMosques(allowedMosqueIds: string[]): Promise<OwnMosque[]> {
  if (allowedMosqueIds.length === 0) {
    return [];
  }
  const client = createAdminClient();
  // fajr_jamaat_time may not exist until its migration is applied.
  let mosques: Omit<OwnMosque, "stats" | "sevenDay" | "participantGroups">[] = [];
  {
    const withTime = await client
      .from("mosques")
      .select(
        "id,slug,name_bn,district_code,upazila_code,area_label_bn,verification_status,is_active,fajr_jamaat_time"
      )
      .in("id", allowedMosqueIds)
      .order("name_bn", { ascending: true });
    if (!withTime.error) {
      mosques = (withTime.data ?? []) as typeof mosques;
    } else {
      const basic = await client
        .from("mosques")
        .select(
          "id,slug,name_bn,district_code,upazila_code,area_label_bn,verification_status,is_active"
        )
        .in("id", allowedMosqueIds)
        .order("name_bn", { ascending: true });
      mosques = ((basic.data ?? []) as Omit<(typeof mosques)[number], "fajr_jamaat_time">[]).map(
        (row) => ({ ...row, fajr_jamaat_time: null })
      );
    }
  }
  const today = dhakaToday();

  return Promise.all(
    mosques.map(async (mosque) => {
      const [
        pledges,
        childPledges,
        mosqueCheckins,
        districtCheckins,
        sevenDayRows,
        groupRows,
        verifiedRows,
      ] = await Promise.all([
        client
          .from("pledges")
          .select("id", { count: "exact", head: true })
          .eq("mosque_id", mosque.id),
        client
          .from("pledges")
          .select("id", { count: "exact", head: true })
          .eq("mosque_id", mosque.id)
          .eq("participant_group", "child_with_guardian"),
        client
          .from("daily_checkins")
          .select("id", { count: "exact", head: true })
          .eq("mosque_id", mosque.id)
          .eq("prayer_date", today)
          .eq("verification_type", "self_reported"),
        client
          .from("daily_checkins")
          .select("id", { count: "exact", head: true })
          .eq("district_code", mosque.district_code)
          .eq("prayer_date", today)
          .eq("verification_type", "self_reported"),
        client
          .from("daily_checkins")
          .select("prayer_date,verification_type")
          .eq("mosque_id", mosque.id)
          .gte("prayer_date", sevenDayStartIso(today))
          .lte("prayer_date", today)
          .limit(20000),
        client.from("pledges").select("participant_group").eq("mosque_id", mosque.id).limit(10000),
        client
          .from("verified_attendance_records")
          .select(
            "mosque_id,prayer_date,teen_count,youth_count,adult_count,guardian_count,child_with_guardian_count"
          )
          .eq("mosque_id", mosque.id)
          .gte("prayer_date", sevenDayStartIso(today))
          .lte("prayer_date", today)
          .limit(100),
      ]);
      const verified = shapeVerifiedAttendance(
        verifiedRows.error ? null : ((verifiedRows.data ?? []) as VerifiedAttendanceRow[]),
        today
      );
      return {
        ...mosque,
        sevenDay: shapeSevenDayCheckins(
          (sevenDayRows.data ?? []) as { prayer_date: string; verification_type: string }[],
          today,
          verified.dailyTotals
        ),
        todayVerifiedAttendance: verified.todayTotal,
        participantGroups: shapeParticipantGroups(
          (groupRows.data ?? []) as { participant_group: string }[]
        ),
        stats: {
          mosquePledges: pledges.count ?? 0,
          childPledges: childPledges.count ?? 0,
          todayMosqueCheckins: mosqueCheckins.count ?? 0,
          todayDistrictCheckins: districtCheckins.count ?? 0,
        },
      };
    })
  );
}

/**
 * Edit own mosque name/area only; slug and district stay locked.
 * Isolation enforced here as well as in the action layer.
 */
export async function updateOwnMosqueInfo(
  mosqueId: string,
  allowedMosqueIds: string[],
  nameBn: string,
  areaLabelBn: string
): Promise<boolean> {
  if (!canAccessMosque(mosqueId, allowedMosqueIds)) {
    return false;
  }
  const name = nameBn.trim();
  const area = areaLabelBn.trim();
  if (name.length < 2 || name.length > 120 || area.length > 160) {
    return false;
  }
  const client = createAdminClient();
  const { error } = await client
    .from("mosques")
    .update({ name_bn: name, area_label_bn: area || null })
    .eq("id", mosqueId);
  return !error;
}
