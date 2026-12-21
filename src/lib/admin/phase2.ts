import { suppressSmallCount, type DistrictStat } from "./shaping";

export interface Campaign {
  id: string;
  title: string;
  announcement: string | null;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
}

export interface Sponsor {
  id: string;
  name: string;
  note: string | null;
  amount_bdt: number | null;
  is_active: boolean;
}

export interface CampaignInput {
  title: string;
  announcement: string | null;
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateCampaignInput(raw: {
  title: string;
  announcement: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}): CampaignInput | null {
  const title = raw.title.trim();
  if (title.length < 2 || title.length > 160) return null;
  const announcement = raw.announcement.trim();
  if (announcement.length > 2000) return null;
  const startDate = raw.startDate.trim() || null;
  const endDate = raw.endDate.trim() || null;
  if (startDate && !DATE_RE.test(startDate)) return null;
  if (endDate && !DATE_RE.test(endDate)) return null;
  if (startDate && endDate && endDate < startDate) return null;
  return {
    title,
    announcement: announcement || null,
    startDate,
    endDate,
    isActive: raw.isActive,
  };
}

export interface SponsorInput {
  name: string;
  note: string | null;
  amountBdt: number | null;
  isActive: boolean;
}

export function validateSponsorInput(raw: {
  name: string;
  note: string;
  amount: string;
  isActive: boolean;
}): SponsorInput | null {
  const name = raw.name.trim();
  if (name.length < 2 || name.length > 160) return null;
  const note = raw.note.trim();
  if (note.length > 500) return null;
  const amountText = raw.amount.trim().replace(/,/g, "");
  let amountBdt: number | null = null;
  if (amountText) {
    amountBdt = Number(amountText);
    if (!Number.isFinite(amountBdt) || amountBdt < 0 || amountBdt > 999999999999) return null;
  }
  return { name, note: note || null, amountBdt, isActive: raw.isActive };
}

function csvCell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export interface AggregateReportInput {
  generatedAtIso: string;
  totalPledges: number;
  childPledgeCount: number;
  todayCheckinsSelfReported: number;
  verifiedMosques: number;
  pendingMosques: number;
  districtStats: DistrictStat[];
  mosques: {
    name_bn: string;
    district_code: string;
    upazila_code: string;
    verification_status: string;
    is_active: boolean;
  }[];
}

/**
 * Aggregate-only CSV: no individual rows, no child data beyond a
 * suppressed aggregate count, no organizer contacts. Check-ins are
 * labelled self-reported, never verified attendance. Small district
 * counts arrive already suppressed (null) and stay blank.
 */
export function buildAggregateCsv(input: AggregateReportInput): string {
  const lines: string[] = [];
  lines.push(["section", "metric", "value", "note"].map(csvCell).join(","));
  lines.push(
    ["summary", "generated_at", input.generatedAtIso, "Asia/Dhaka report"].map(csvCell).join(",")
  );
  lines.push(["summary", "total_pledges", input.totalPledges, "all groups"].map(csvCell).join(","));
  lines.push(
    [
      "summary",
      "child_pledges_aggregate",
      suppressSmallCount(input.childPledgeCount),
      "aggregate only; counts 1-4 suppressed",
    ]
      .map(csvCell)
      .join(",")
  );
  lines.push(
    [
      "summary",
      "today_checkins_self_reported",
      input.todayCheckinsSelfReported,
      "self-reported, not verified attendance",
    ]
      .map(csvCell)
      .join(",")
  );
  lines.push(
    ["summary", "verified_active_mosques", input.verifiedMosques, ""].map(csvCell).join(",")
  );
  lines.push(["summary", "pending_mosques", input.pendingMosques, ""].map(csvCell).join(","));
  lines.push("");
  lines.push(
    ["district", "pledges_excluding_children", "today_checkins_self_reported", "note"]
      .map(csvCell)
      .join(",")
  );
  for (const row of input.districtStats) {
    lines.push(
      [row.district_code, row.pledges, row.todayCheckins, "counts 1-4 suppressed"]
        .map(csvCell)
        .join(",")
    );
  }
  lines.push("");
  lines.push(
    ["mosque_name", "district", "upazila", "verification_status", "is_active"]
      .map(csvCell)
      .join(",")
  );
  for (const mosque of input.mosques) {
    lines.push(
      [
        mosque.name_bn,
        mosque.district_code,
        mosque.upazila_code,
        mosque.verification_status,
        mosque.is_active ? "true" : "false",
      ]
        .map(csvCell)
        .join(",")
    );
  }
  return lines.join("\n") + "\n";
}
