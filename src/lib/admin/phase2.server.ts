import "server-only";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { createAdminClient } from "./data.server";
import type { Campaign, CampaignInput, Sponsor, SponsorInput } from "./phase2";

/**
 * Campaign + sponsor data. Server-only, service-role; callers verify the
 * Super Admin allowlist for writes. Public reads expose only active rows.
 * Everything degrades gracefully (null/[]) before the phase-2 migration
 * is applied or in demo mode.
 */

export async function fetchActiveCampaign(): Promise<Campaign | null> {
  if (getFeatureMode() !== "supabase") return null;
  try {
    const { data, error } = await createAdminClient()
      .from("campaigns")
      .select("id,title,announcement,start_date,end_date,is_active")
      .eq("is_active", true)
      .abortSignal(AbortSignal.timeout(2500))
      .limit(1)
      .maybeSingle();
    if (error) return null;
    return (data as Campaign | null) ?? null;
  } catch {
    return null;
  }
}

export async function fetchLatestCampaign(): Promise<Campaign | null> {
  try {
    const { data, error } = await createAdminClient()
      .from("campaigns")
      .select("id,title,announcement,start_date,end_date,is_active")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return null;
    return (data as Campaign | null) ?? null;
  } catch {
    return null;
  }
}

/** Upsert the single managed campaign row; returns its id or null. */
export async function saveCampaign(input: CampaignInput): Promise<string | null> {
  try {
    const client = createAdminClient();
    const existing = await fetchLatestCampaign();
    const row = {
      title: input.title,
      announcement: input.announcement,
      start_date: input.startDate,
      end_date: input.endDate,
      is_active: input.isActive,
      updated_at: new Date().toISOString(),
    };
    if (existing) {
      const { error } = await client.from("campaigns").update(row).eq("id", existing.id);
      return error ? null : existing.id;
    }
    const { data, error } = await client.from("campaigns").insert(row).select("id").single();
    return error || !data ? null : (data as { id: string }).id;
  } catch {
    return null;
  }
}

export async function fetchSponsors(activeOnly: boolean): Promise<Sponsor[]> {
  if (activeOnly && getFeatureMode() !== "supabase") return [];
  try {
    let query = createAdminClient()
      .from("sponsors")
      .select("id,name,note,amount_bdt,is_active")
      .order("created_at", { ascending: true })
      .limit(200);
    if (activeOnly) query = query.eq("is_active", true).abortSignal(AbortSignal.timeout(2500));
    const { data, error } = await query;
    if (error) return [];
    return ((data ?? []) as Sponsor[]).map((s) => ({
      ...s,
      amount_bdt: s.amount_bdt === null ? null : Number(s.amount_bdt),
    }));
  } catch {
    return [];
  }
}

export async function createSponsor(input: SponsorInput): Promise<string | null> {
  try {
    const { data, error } = await createAdminClient()
      .from("sponsors")
      .insert({
        name: input.name,
        note: input.note,
        amount_bdt: input.amountBdt,
        is_active: input.isActive,
      })
      .select("id")
      .single();
    return error || !data ? null : (data as { id: string }).id;
  } catch {
    return null;
  }
}

export async function updateSponsor(id: string, input: SponsorInput): Promise<boolean> {
  try {
    const { error } = await createAdminClient()
      .from("sponsors")
      .update({
        name: input.name,
        note: input.note,
        amount_bdt: input.amountBdt,
        is_active: input.isActive,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    return !error;
  } catch {
    return false;
  }
}

export async function deleteSponsor(id: string): Promise<boolean> {
  try {
    const { error } = await createAdminClient().from("sponsors").delete().eq("id", id);
    return !error;
  } catch {
    return false;
  }
}
