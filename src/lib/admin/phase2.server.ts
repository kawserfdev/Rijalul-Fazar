import "server-only";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { createAdminClient } from "./data.server";
import type { Campaign, CampaignInput, Sponsor, SponsorInput } from "./phase2";
import { isCampaignDue } from "@/lib/dashboard-functionality";

/**
 * Campaign + sponsor data. Server-only, service-role; callers verify the
 * Super Admin allowlist for writes. Public reads expose only active rows.
 * Everything degrades gracefully (null/[]) before the phase-2 migration
 * is applied or in demo mode.
 */

function isAbortError(error: { message?: string } | null): boolean {
  return /abort/i.test(error?.message ?? "");
}

export async function fetchActiveCampaign(now: Date = new Date()): Promise<Campaign | null> {
  if (getFeatureMode() !== "supabase") return null;
  try {
    const client = createAdminClient();
    // scheduled_at exists only after migration 20261222000400; fall back
    // to the pre-scheduling column set so the banner keeps working.
    let campaign: Campaign | null = null;
    const withSchedule = await client
      .from("campaigns")
      .select("id,title,announcement,start_date,end_date,is_active,scheduled_at")
      .eq("is_active", true)
      .abortSignal(AbortSignal.timeout(2500))
      .limit(1)
      .maybeSingle();
    if (!withSchedule.error) {
      campaign = (withSchedule.data as Campaign | null) ?? null;
    } else if (isAbortError(withSchedule.error)) {
      return null;
    } else {
      const basic = await client
        .from("campaigns")
        .select("id,title,announcement,start_date,end_date,is_active")
        .eq("is_active", true)
        .abortSignal(AbortSignal.timeout(2500))
        .limit(1)
        .maybeSingle();
      if (basic.error) return null;
      const row = basic.data as Omit<Campaign, "scheduled_at"> | null;
      campaign = row ? { ...row, scheduled_at: null } : null;
    }
    // Announcement scheduling: a future scheduled_at hides the banner
    // until it is due, even when is_active is on.
    if (campaign && !isCampaignDue(campaign.scheduled_at, now)) return null;
    return campaign;
  } catch {
    return null;
  }
}

export async function fetchLatestCampaign(): Promise<Campaign | null> {
  try {
    const client = createAdminClient();
    const withSchedule = await client
      .from("campaigns")
      .select("id,title,announcement,start_date,end_date,is_active,scheduled_at")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!withSchedule.error) return (withSchedule.data as Campaign | null) ?? null;
    const basic = await client
      .from("campaigns")
      .select("id,title,announcement,start_date,end_date,is_active")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (basic.error) return null;
    const row = basic.data as Omit<Campaign, "scheduled_at"> | null;
    return row ? { ...row, scheduled_at: null } : null;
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
      scheduled_at: input.scheduledAt,
      updated_at: new Date().toISOString(),
    };
    // Pre-migration fallback: save without scheduled_at rather than fail.
    const rowWithoutSchedule = { ...row, scheduled_at: undefined };
    delete rowWithoutSchedule.scheduled_at;
    if (existing) {
      const first = await client.from("campaigns").update(row).eq("id", existing.id);
      if (!first.error) return existing.id;
      const retry = await client.from("campaigns").update(rowWithoutSchedule).eq("id", existing.id);
      return retry.error ? null : existing.id;
    }
    const first = await client.from("campaigns").insert(row).select("id").single();
    if (!first.error && first.data) return (first.data as { id: string }).id;
    const retry = await client.from("campaigns").insert(rowWithoutSchedule).select("id").single();
    return retry.error || !retry.data ? null : (retry.data as { id: string }).id;
  } catch {
    return null;
  }
}

export async function fetchSponsors(activeOnly: boolean): Promise<Sponsor[]> {
  if (activeOnly && getFeatureMode() !== "supabase") return [];
  try {
    const client = createAdminClient();
    const run = async (columns: string) => {
      let query = client
        .from("sponsors")
        .select(columns)
        .order("created_at", { ascending: true })
        .limit(200);
      if (activeOnly) query = query.eq("is_active", true).abortSignal(AbortSignal.timeout(2500));
      return query;
    };
    // logo_url exists only after migration 20261222000400.
    const withLogo = await run("id,name,note,amount_bdt,is_active,logo_url");
    let rows: Sponsor[];
    if (!withLogo.error) {
      rows = (withLogo.data ?? []) as unknown as Sponsor[];
    } else if (activeOnly && isAbortError(withLogo.error)) {
      return [];
    } else {
      const basic = await run("id,name,note,amount_bdt,is_active");
      if (basic.error) return [];
      rows = ((basic.data ?? []) as unknown as Omit<Sponsor, "logo_url">[]).map((row) => ({
        ...row,
        logo_url: null,
      }));
    }
    return rows.map((sponsor) => ({
      ...sponsor,
      amount_bdt: sponsor.amount_bdt === null ? null : Number(sponsor.amount_bdt),
    }));
  } catch {
    return [];
  }
}

export async function createSponsor(input: SponsorInput): Promise<string | null> {
  try {
    const client = createAdminClient();
    const first = await client
      .from("sponsors")
      .insert({
        name: input.name,
        note: input.note,
        amount_bdt: input.amountBdt,
        is_active: input.isActive,
        logo_url: input.logoUrl,
      })
      .select("id")
      .single();
    if (!first.error && first.data) return (first.data as { id: string }).id;
    // Pre-migration fallback without logo_url.
    const retry = await client
      .from("sponsors")
      .insert({
        name: input.name,
        note: input.note,
        amount_bdt: input.amountBdt,
        is_active: input.isActive,
      })
      .select("id")
      .single();
    return retry.error || !retry.data ? null : (retry.data as { id: string }).id;
  } catch {
    return null;
  }
}

export async function updateSponsor(id: string, input: SponsorInput): Promise<boolean> {
  try {
    const client = createAdminClient();
    const base = {
      name: input.name,
      note: input.note,
      amount_bdt: input.amountBdt,
      is_active: input.isActive,
      updated_at: new Date().toISOString(),
    };
    const first = await client
      .from("sponsors")
      .update({ ...base, logo_url: input.logoUrl })
      .eq("id", id);
    if (!first.error) return true;
    const retry = await client.from("sponsors").update(base).eq("id", id);
    return !retry.error;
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
