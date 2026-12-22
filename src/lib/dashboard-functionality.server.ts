import "server-only";
import { createAdminClient } from "@/lib/admin/data.server";
import { getFeatureMode } from "@/lib/feature-mode.server";
import {
  dhakaTodayIso,
  filterDueAnnouncements,
  shapeVerifiedAttendance,
  SPONSOR_LOGO_TYPES,
  type AnnouncementInput,
  type SchedulableAnnouncement,
  type VerifiedAttendanceInput,
  type VerifiedAttendanceRow,
  type VerifiedAttendanceSummary,
  type Volunteer,
  type VolunteerInput,
} from "./dashboard-functionality";

/**
 * Server data for the dashboard functionality gaps. Service-role only;
 * callers MUST verify authorization first (Super Admin allowlist, or
 * mosque-admin membership for own-mosque writes). Everything degrades
 * gracefully before migration 20261222000400 is applied: reads return
 * empty/unavailable, writes return "migration-pending" so the UI can
 * show an honest Bangla notice instead of pretending success.
 */

export type WriteResult = "ok" | "migration-pending" | "invalid";

function isMissingRelation(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST205" ||
    error.code === "PGRST204" ||
    /does not exist|schema cache|Could not find/i.test(error.message ?? "")
  );
}

/* ------------------------------------------------------------------ */
/* Verified attendance                                                 */
/* ------------------------------------------------------------------ */

/**
 * Verified attendance summary, optionally scoped to mosques. Returns
 * null totals when the table is unavailable — never a fabricated zero.
 * This metric is separate from self-reported check-ins by design.
 */
export async function fetchVerifiedAttendance(
  mosqueIds?: string[]
): Promise<VerifiedAttendanceSummary> {
  const today = dhakaTodayIso();
  if (mosqueIds && mosqueIds.length === 0) {
    return shapeVerifiedAttendance([], today);
  }
  try {
    let query = createAdminClient()
      .from("verified_attendance_records")
      .select(
        "mosque_id,prayer_date,teen_count,youth_count,adult_count,guardian_count,child_with_guardian_count"
      )
      .order("prayer_date", { ascending: false })
      .limit(20000);
    if (mosqueIds) query = query.in("mosque_id", mosqueIds);
    const { data, error } = await query;
    if (error) return shapeVerifiedAttendance(null, today);
    return shapeVerifiedAttendance((data ?? []) as VerifiedAttendanceRow[], today);
  } catch {
    return shapeVerifiedAttendance(null, today);
  }
}

/** Today's confirmed counts for one mosque (for pre-filling the panel). */
export async function fetchTodayVerifiedCounts(
  mosqueId: string
): Promise<{ counts: VerifiedAttendanceInput["counts"]; source: "qr" | "manual" } | null> {
  try {
    const { data, error } = await createAdminClient()
      .from("verified_attendance_records")
      .select("teen_count,youth_count,adult_count,guardian_count,child_with_guardian_count,source")
      .eq("mosque_id", mosqueId)
      .eq("prayer_date", dhakaTodayIso())
      .maybeSingle();
    if (error || !data) return null;
    const row = data as {
      teen_count: number;
      youth_count: number;
      adult_count: number;
      guardian_count: number;
      child_with_guardian_count: number;
      source: "qr" | "manual";
    };
    return {
      source: row.source,
      counts: {
        teen: row.teen_count,
        youth: row.youth_count,
        adult: row.adult_count,
        guardian: row.guardian_count,
        child_with_guardian: row.child_with_guardian_count,
      },
    };
  } catch {
    return null;
  }
}

/**
 * Record mosque-admin confirmed verified attendance. One row per mosque
 * per day: re-confirming updates the aggregate instead of double
 * counting. Caller has already verified own-mosque access and that the
 * scanned/typed code matches the mosque slug.
 */
export async function recordVerifiedAttendance(
  input: VerifiedAttendanceInput,
  confirmedByEmail: string
): Promise<WriteResult> {
  try {
    const { error } = await createAdminClient().from("verified_attendance_records").upsert(
      {
        mosque_id: input.mosqueId,
        prayer_date: input.prayerDate,
        teen_count: input.counts.teen,
        youth_count: input.counts.youth,
        adult_count: input.counts.adult,
        guardian_count: input.counts.guardian,
        child_with_guardian_count: input.counts.child_with_guardian,
        source: input.source,
        confirmed_by_email: confirmedByEmail,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "mosque_id,prayer_date" }
    );
    if (!error) return "ok";
    return isMissingRelation(error) ? "migration-pending" : "invalid";
  } catch {
    return "migration-pending";
  }
}

/* ------------------------------------------------------------------ */
/* Announcements (scheduled)                                           */
/* ------------------------------------------------------------------ */

/** All announcements for the Super Admin board, including future ones. */
export async function fetchAllAnnouncements(): Promise<{
  announcements: SchedulableAnnouncement[];
  available: boolean;
}> {
  try {
    const { data, error } = await createAdminClient()
      .from("announcements")
      .select("id,title,body,scheduled_at,is_active,created_at")
      .order("scheduled_at", { ascending: false })
      .limit(100);
    if (error) return { announcements: [], available: false };
    return { announcements: (data ?? []) as SchedulableAnnouncement[], available: true };
  } catch {
    return { announcements: [], available: false };
  }
}

/**
 * Public announcements: active AND scheduled time due. The due filter is
 * applied in the query and re-checked in code, so a future announcement
 * can never leak early.
 */
export async function fetchDueAnnouncements(
  now: Date = new Date()
): Promise<SchedulableAnnouncement[]> {
  if (getFeatureMode() !== "supabase") return [];
  try {
    const { data, error } = await createAdminClient()
      .from("announcements")
      .select("id,title,body,scheduled_at,is_active,created_at")
      .eq("is_active", true)
      .lte("scheduled_at", now.toISOString())
      .order("scheduled_at", { ascending: false })
      .limit(20)
      .abortSignal(AbortSignal.timeout(2500));
    if (error) return [];
    return filterDueAnnouncements((data ?? []) as SchedulableAnnouncement[], now);
  } catch {
    return [];
  }
}

export async function createAnnouncement(
  input: AnnouncementInput,
  createdBy: string
): Promise<{ result: WriteResult; id: string | null }> {
  try {
    const { data, error } = await createAdminClient()
      .from("announcements")
      .insert({
        title: input.title,
        body: input.body,
        scheduled_at: input.scheduledAtIso,
        is_active: input.isActive,
        created_by: createdBy,
      })
      .select("id")
      .single();
    if (error || !data) {
      return { result: isMissingRelation(error) ? "migration-pending" : "invalid", id: null };
    }
    return { result: "ok", id: (data as { id: string }).id };
  } catch {
    return { result: "migration-pending", id: null };
  }
}

export async function deleteAnnouncement(id: string): Promise<WriteResult> {
  try {
    const { error } = await createAdminClient().from("announcements").delete().eq("id", id);
    if (!error) return "ok";
    return isMissingRelation(error) ? "migration-pending" : "invalid";
  } catch {
    return "migration-pending";
  }
}

/* ------------------------------------------------------------------ */
/* Volunteers                                                          */
/* ------------------------------------------------------------------ */

/**
 * Volunteer list. `mosqueIds` undefined = all (Super Admin); otherwise
 * only those mosques' volunteers (mosque-admin own-mosque isolation).
 * Contacts are private and only ever returned to admin panels.
 */
export async function fetchVolunteers(mosqueIds?: string[]): Promise<{
  volunteers: Volunteer[];
  available: boolean;
}> {
  if (mosqueIds && mosqueIds.length === 0) return { volunteers: [], available: true };
  try {
    let query = createAdminClient()
      .from("volunteers")
      .select("id,mosque_id,name,role_label,contact_private,is_active,created_at")
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(500);
    if (mosqueIds) query = query.in("mosque_id", mosqueIds);
    const { data, error } = await query;
    if (error) return { volunteers: [], available: false };
    return { volunteers: (data ?? []) as Volunteer[], available: true };
  } catch {
    return { volunteers: [], available: false };
  }
}

export async function createVolunteer(
  input: VolunteerInput,
  createdBy: string
): Promise<{ result: WriteResult; id: string | null }> {
  try {
    const { data, error } = await createAdminClient()
      .from("volunteers")
      .insert({
        mosque_id: input.mosqueId,
        name: input.name,
        role_label: input.roleLabel,
        contact_private: input.contactPrivate,
        created_by: createdBy,
      })
      .select("id")
      .single();
    if (error || !data) {
      return { result: isMissingRelation(error) ? "migration-pending" : "invalid", id: null };
    }
    return { result: "ok", id: (data as { id: string }).id };
  } catch {
    return { result: "migration-pending", id: null };
  }
}

/**
 * Soft-remove a volunteer. When `allowedMosqueIds` is given (mosque
 * admin), the row must belong to one of those mosques.
 */
export async function removeVolunteer(
  id: string,
  allowedMosqueIds?: string[]
): Promise<WriteResult> {
  try {
    const client = createAdminClient();
    if (allowedMosqueIds) {
      const { data, error } = await client
        .from("volunteers")
        .select("id,mosque_id")
        .eq("id", id)
        .maybeSingle();
      if (error) return isMissingRelation(error) ? "migration-pending" : "invalid";
      const row = data as { mosque_id: string | null } | null;
      if (!row || !row.mosque_id || !allowedMosqueIds.includes(row.mosque_id)) {
        return "invalid";
      }
    }
    const { error } = await client
      .from("volunteers")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (!error) return "ok";
    return isMissingRelation(error) ? "migration-pending" : "invalid";
  } catch {
    return "migration-pending";
  }
}

/* ------------------------------------------------------------------ */
/* Sponsor logo upload (Supabase Storage)                              */
/* ------------------------------------------------------------------ */

/**
 * Upload a validated sponsor logo to the public-read sponsor-logos
 * bucket and return its public URL. Returns migration-pending when the
 * bucket does not exist yet; caller then shows the honest notice and
 * the admin can use the validated logo URL field instead.
 */
export async function uploadSponsorLogo(
  sponsorId: string,
  file: File
): Promise<{ result: WriteResult; publicUrl: string | null }> {
  const ext = SPONSOR_LOGO_TYPES[file.type];
  if (!ext) return { result: "invalid", publicUrl: null };
  try {
    const client = createAdminClient();
    const path = `sponsors/${sponsorId}-${Date.now()}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { error } = await client.storage
      .from("sponsor-logos")
      .upload(path, bytes, { contentType: file.type, upsert: false });
    if (error) {
      const missing = /bucket|not found/i.test(error.message ?? "");
      return { result: missing ? "migration-pending" : "invalid", publicUrl: null };
    }
    const { data } = client.storage.from("sponsor-logos").getPublicUrl(path);
    return { result: "ok", publicUrl: data.publicUrl };
  } catch {
    return { result: "migration-pending", publicUrl: null };
  }
}

export async function setSponsorLogoUrl(
  sponsorId: string,
  logoUrl: string | null
): Promise<WriteResult> {
  try {
    const { error } = await createAdminClient()
      .from("sponsors")
      .update({ logo_url: logoUrl, updated_at: new Date().toISOString() })
      .eq("id", sponsorId);
    if (!error) return "ok";
    return isMissingRelation(error) ? "migration-pending" : "invalid";
  } catch {
    return "migration-pending";
  }
}
