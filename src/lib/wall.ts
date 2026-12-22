export type WallEntry = {
  serialNumber: number;
  label: string;
  districtCode: string;
  startDate: string;
  participantGroup?: string;
};

/** Day of the 40-day journey (1-based), capped; null if unknown/future. */
export function pledgeDay(startDate: string, today = new Date()): number | null {
  const start = new Date(`${startDate}T00:00:00+06:00`);
  if (Number.isNaN(start.getTime())) return null;
  const diff = Math.floor((today.getTime() - start.getTime()) / 86400000) + 1;
  if (diff < 1) return null;
  return Math.min(diff, 40);
}

export function filterWallEntries(
  entries: WallEntry[],
  filters: { district: string; group: string; status: string },
  today = new Date()
): WallEntry[] {
  return entries.filter((entry) => {
    if (filters.district !== "all" && entry.districtCode !== filters.district) return false;
    if (filters.group !== "all" && entry.participantGroup !== filters.group) return false;
    const day = pledgeDay(entry.startDate, today);
    if (filters.status === "ongoing" && (day === null || day >= 40)) return false;
    if (filters.status === "completed" && day !== 40) return false;
    return true;
  });
}

export const REPORT_REASONS = [
  { value: "wrong_info", label: "ভুল তথ্য মনে হচ্ছে" },
  { value: "inappropriate", label: "অনুপযুক্ত মনে হচ্ছে" },
  { value: "privacy", label: "গোপনীয়তা নিয়ে উদ্বেগ" },
  { value: "other", label: "অন্য কারণ" },
] as const;
