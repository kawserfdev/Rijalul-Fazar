import type { ModerationStatus, ParticipantGroup } from "@/types/database";

export interface WallModerationRow {
  id: string;
  serial_number: number;
  display_label: string | null;
  participant_group: ParticipantGroup;
  district_code: string;
  moderation_status: ModerationStatus;
  created_at: string;
}

/**
 * Child pledges are aggregate-only in admin: individual child rows must
 * never reach the dashboard, even if a query accidentally returns them.
 */
export function shapeWallModeration(rows: WallModerationRow[]): WallModerationRow[] {
  return rows.filter((row) => row.participant_group !== "child_with_guardian");
}

export function nextModerationStatus(current: ModerationStatus): ModerationStatus {
  return current === "visible" ? "hidden" : "visible";
}

/** Small-count suppression threshold (matches DB privacy_thresholds: 1-4 hidden). */
export const SMALL_COUNT_THRESHOLD = 5;

export function suppressSmallCount(count: number): number | null {
  return count > 0 && count < SMALL_COUNT_THRESHOLD ? null : count;
}

export interface DistrictStat {
  district_code: string;
  pledges: number | null;
  todayCheckins: number | null;
}

export function shapeDistrictStats(
  pledgeRows: { district_code: string }[],
  checkinRows: { district_code: string; self_reported_count: number }[]
): DistrictStat[] {
  const map = new Map<string, { pledges: number; checkins: number }>();
  for (const row of pledgeRows) {
    const entry = map.get(row.district_code) ?? { pledges: 0, checkins: 0 };
    entry.pledges += 1;
    map.set(row.district_code, entry);
  }
  for (const row of checkinRows) {
    const entry = map.get(row.district_code) ?? { pledges: 0, checkins: 0 };
    entry.checkins += row.self_reported_count;
    map.set(row.district_code, entry);
  }
  return [...map.entries()]
    .map(([district_code, v]) => ({
      district_code,
      pledges: suppressSmallCount(v.pledges),
      todayCheckins: suppressSmallCount(v.checkins),
    }))
    .sort((a, b) => (b.pledges ?? 0) - (a.pledges ?? 0));
}

/** Latin slug for manually added mosques; falls back to district+timestamp-ish suffix handled by caller. */
export function slugifyMosque(nameEn: string, districtCode: string): string {
  const base = nameEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return base.length >= 3 ? base : `${districtCode}-mosque`;
}

export function isValidJamaatTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
