import { suppressSmallCount } from "./admin/shaping";
import type { ParticipantGroup } from "@/types/database";

/**
 * Pure shaping for the HTML-exact dashboards (Stitch 9._organizer /
 * 3.1_global_analytics): a real 7-day check-in bar series and an
 * aggregate pledge breakdown. Honesty rules encoded here:
 * - self-reported and mosque-verified check-ins are NEVER merged into
 *   one number; each series is labelled separately in the UI.
 * - small counts (1-4) are suppressed (null) so a chart or table can
 *   never single out a tiny group; the UI shows "<৫ (গোপন)".
 * - child pledges appear only as an aggregate count, never as rows.
 */

export interface CheckinDayRow {
  prayer_date: string;
  verification_type: string;
}

export interface SevenDayPoint {
  /** ISO date (YYYY-MM-DD), Asia/Dhaka prayer date. */
  date: string;
  /** Short Bangla weekday, e.g. শনি, রবি, সোম. */
  weekdayBn: string;
  /** Self-reported check-ins; null when suppressed (1-4). */
  selfReported: number | null;
  /** Mosque-verified check-ins; null when suppressed (1-4). */
  verifiedMosque: number | null;
}

const WEEKDAY_BN = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"] as const;

function parseIsoDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** First date (inclusive) of the 7-day window ending on `todayIso`. */
export function sevenDayStartIso(todayIso: string): string {
  const start = parseIsoDate(todayIso);
  start.setUTCDate(start.getUTCDate() - 6);
  return toIsoDate(start);
}

/**
 * Shape raw check-in rows into the last 7 days ending on `todayIso`
 * (oldest first, matching the design's শনি…শুক্র bar order for the
 * current week). Days with no rows are honest zeroes.
 */
export function shapeSevenDayCheckins(
  rows: CheckinDayRow[],
  todayIso: string,
  /**
   * Mosque-admin confirmed verified attendance, already aggregated per
   * day (verified_attendance_records). Added to the verified series
   * ONLY — never to self-reported, and the two series stay separate.
   */
  verifiedDailyTotals: { prayer_date: string; count: number }[] = []
): SevenDayPoint[] {
  const counts = new Map<string, { self: number; verified: number }>();
  for (const row of rows) {
    const entry = counts.get(row.prayer_date) ?? { self: 0, verified: 0 };
    if (row.verification_type === "verified_mosque") {
      entry.verified += 1;
    } else {
      entry.self += 1;
    }
    counts.set(row.prayer_date, entry);
  }
  for (const row of verifiedDailyTotals) {
    const entry = counts.get(row.prayer_date) ?? { self: 0, verified: 0 };
    entry.verified += row.count;
    counts.set(row.prayer_date, entry);
  }
  const points: SevenDayPoint[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = parseIsoDate(todayIso);
    day.setUTCDate(day.getUTCDate() - offset);
    const date = toIsoDate(day);
    const entry = counts.get(date) ?? { self: 0, verified: 0 };
    points.push({
      date,
      weekdayBn: WEEKDAY_BN[day.getUTCDay()] ?? "",
      selfReported: suppressSmallCount(entry.self),
      verifiedMosque: suppressSmallCount(entry.verified),
    });
  }
  return points;
}

export const PARTICIPANT_GROUP_LABELS: Record<ParticipantGroup, string> = {
  teen: "কিশোর",
  youth: "তরুণ (ফজরের পথিক)",
  adult: "প্রাপ্তবয়স্ক (ভোরের সাথী)",
  guardian: "সচেতন অভিভাবক",
  child_with_guardian: "শিশু (অভিভাবকসহ) — শুধু সমষ্টিগত",
};

const GROUP_ORDER: ParticipantGroup[] = [
  "teen",
  "youth",
  "adult",
  "guardian",
  "child_with_guardian",
];

export interface ParticipantGroupAggregate {
  group: ParticipantGroup;
  label: string;
  /** Aggregate count; null when suppressed (1-4). */
  count: number | null;
}

/** Aggregate pledge counts by participant group; never individual rows. */
export function shapeParticipantGroups(
  rows: { participant_group: string }[]
): ParticipantGroupAggregate[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.participant_group, (counts.get(row.participant_group) ?? 0) + 1);
  }
  return GROUP_ORDER.map((group) => ({
    group,
    label: PARTICIPANT_GROUP_LABELS[group],
    count: suppressSmallCount(counts.get(group) ?? 0),
  }));
}

/** Display helper: suppressed counts read "<৫ (গোপন)", never a fake 0. */
export function isSuppressed(value: number | null): boolean {
  return value === null;
}
