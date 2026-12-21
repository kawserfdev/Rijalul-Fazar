import "server-only";
import { createAdminClient } from "@/lib/admin/data.server";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { shapeQrAggregates, type QrMosqueAggregate } from "./phase3";

/**
 * Phase 3 server data: anonymous Wake-Up invite counter + QR
 * self-reported check-in aggregates. Service-role only; everything
 * degrades gracefully (null / no-op) before the phase-3 migration is
 * applied or in demo mode. No personal or child data is stored.
 */

export interface Phase3Aggregates {
  /** Null when the counter table is not available yet. */
  wakeUpInvitesGenerated: number | null;
  qrByMosque: QrMosqueAggregate[];
  qrTotal: number | null;
  qrToday: number | null;
}

function dhakaToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

/** Count one generated invite. Anonymous; failure is silent by design. */
export async function recordWakeUpInviteGenerated(): Promise<void> {
  if (getFeatureMode() !== "supabase") return;
  try {
    await createAdminClient().from("wake_up_invite_events").insert({});
  } catch {
    // Table not applied yet — invite generation still works client-side.
  }
}

/**
 * Count one QR-arrived self-reported check-in for a mosque.
 * This is an aggregate counter only; it is NOT verified attendance.
 */
export async function recordQrCheckin(mosqueId: string): Promise<void> {
  if (getFeatureMode() !== "supabase") return;
  try {
    await createAdminClient()
      .from("qr_checkin_events")
      .insert({ mosque_id: mosqueId, prayer_date: dhakaToday() });
  } catch {
    // Table not applied yet — the check-in itself already succeeded.
  }
}

export async function fetchPhase3Aggregates(): Promise<Phase3Aggregates> {
  const empty: Phase3Aggregates = {
    wakeUpInvitesGenerated: null,
    qrByMosque: [],
    qrTotal: null,
    qrToday: null,
  };
  if (getFeatureMode() !== "supabase") return empty;
  try {
    const client = createAdminClient();
    const [invites, qrRows] = await Promise.all([
      client.from("wake_up_invite_events").select("id", { count: "exact", head: true }),
      client.from("qr_checkin_events").select("mosque_id,prayer_date").limit(20000),
    ]);
    const shaped = qrRows.error
      ? null
      : shapeQrAggregates(
          (qrRows.data ?? []) as { mosque_id: string; prayer_date: string }[],
          dhakaToday()
        );
    return {
      wakeUpInvitesGenerated: invites.error ? null : (invites.count ?? 0),
      qrByMosque: shaped?.byMosque ?? [],
      qrTotal: shaped?.total ?? null,
      qrToday: shaped?.today ?? null,
    };
  } catch {
    return empty;
  }
}

export interface QrMosque {
  id: string;
  slug: string;
  nameBn: string;
  districtCode: string;
  upazilaCode: string;
}

/**
 * Resolve a QR slug to a verified, active mosque via the public view.
 * Returns null for unknown/unverified slugs or in demo mode.
 */
export async function resolveQrMosque(slug: string): Promise<QrMosque | null> {
  if (getFeatureMode() !== "supabase") return null;
  try {
    const { createSupabaseServerClient } = await import("@/lib/supabase/server");
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("public_mosques")
      .select("id,slug,name_bn,district_code,upazila_code,verification_status")
      .eq("slug", slug)
      .eq("verification_status", "verified")
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    return {
      id: data.id,
      slug: data.slug,
      nameBn: data.name_bn,
      districtCode: data.district_code,
      upazilaCode: data.upazila_code,
    };
  } catch {
    return null;
  }
}
