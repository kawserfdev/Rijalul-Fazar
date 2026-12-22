import "server-only";
import { createAdminClient } from "@/lib/admin/data.server";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { getDhakaDateString } from "@/lib/security/dedupe";

export interface HomeStats {
  /** Display total of today's self-reported check-ins (suppressed districts excluded). */
  todayCheckins: number;
  /** True when at least one district count is suppressed (1–4, not published). */
  todaySuppressed: boolean;
  activeMosques: number;
  totalPledges: number;
  /** district_code -> display count (null = suppressed 1–4). */
  districtCounts: Record<string, number | null>;
}

const EMPTY: HomeStats = {
  todayCheckins: 0,
  todaySuppressed: false,
  activeMosques: 0,
  totalPledges: 0,
  districtCounts: {},
};

/** Real counts only — never fabricated. Degrades to honest zeros. */
export async function fetchHomeStats(): Promise<HomeStats> {
  if (getFeatureMode() !== "supabase") return EMPTY;
  try {
    const client = createAdminClient();
    const today = getDhakaDateString();
    const [stats, mosques, pledges] = await Promise.all([
      client
        .from("public_district_daily_stats")
        .select("district_code, self_reported_display_count, self_reported_suppressed")
        .eq("prayer_date", today)
        .abortSignal(AbortSignal.timeout(2500)),
      client
        .from("mosques")
        .select("id", { count: "exact", head: true })
        .eq("verification_status", "verified")
        .eq("is_active", true)
        .abortSignal(AbortSignal.timeout(2500)),
      client
        .from("pledges")
        .select("id", { count: "exact", head: true })
        .abortSignal(AbortSignal.timeout(2500)),
    ]);
    const districtCounts: Record<string, number | null> = {};
    let todayCheckins = 0;
    let todaySuppressed = false;
    for (const row of stats.data ?? []) {
      if (row.self_reported_suppressed) {
        districtCounts[row.district_code] = null;
        todaySuppressed = true;
      } else {
        const count = row.self_reported_display_count ?? 0;
        districtCounts[row.district_code] = (districtCounts[row.district_code] ?? 0) + count;
        todayCheckins += count;
      }
    }
    return {
      todayCheckins,
      todaySuppressed,
      activeMosques: mosques.count ?? 0,
      totalPledges: pledges.count ?? 0,
      districtCounts,
    };
  } catch {
    return EMPTY;
  }
}
