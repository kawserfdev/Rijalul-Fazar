import { z } from "zod";
import { suppressSmallCount, type DistrictStat } from "./admin/shaping";
import { toBanglaDigits } from "./date";
import type { ParticipantGroup } from "@/types/database";

/**
 * Dashboard functionality gaps (2026-12-22): PDF report shaping, QR/manual
 * verified attendance, campaign calendar, volunteers, sponsor logos and
 * announcement scheduling — pure helpers + zod schemas shared by client
 * and server so validation is identical on both sides.
 *
 * Honesty/privacy rules encoded here:
 * - Verified attendance is a SEPARATE metric from self-reported check-ins;
 *   the two are never added together anywhere in this module.
 * - A QR scan alone is NOT verified attendance. Only a mosque admin
 *   confirming aggregate counts records verified attendance.
 * - No child personal data: children appear only as an aggregate count
 *   (child_with_guardian), never name/photo/phone/address/serial.
 * - Small counts (1-4) are suppressed in report output.
 */

export const MIGRATION_PENDING_BN =
  "এই সুবিধার ডাটাবেস migration এখনো চালানো হয়নি — তথ্য সংরক্ষণ হয়নি। Super Admin migration চালালে এটি কাজ করবে, ইনশাআল্লাহ।";

/** Honest Bangla notices surfaced via ?notice=<code> after server actions. */
export const NOTICE_MESSAGES_BN: Record<string, string> = {
  "migration-pending": MIGRATION_PENDING_BN,
  "verified-saved": "যাচাইকৃত হাজিরা সংরক্ষিত হয়েছে। এটি স্ব-প্রতিবেদিত চেক-ইন থেকে আলাদা হিসাব।",
  "verified-invalid":
    "যাচাইকৃত হাজিরা সংরক্ষণ হয়নি — মসজিদের কোড মিলেছে কি না ও সংখ্যাগুলো ঠিক আছে কি না দেখুন।",
  "volunteer-saved": "স্বেচ্ছাসেবী তালিকায় যোগ হয়েছে।",
  "volunteer-removed": "স্বেচ্ছাসেবী তালিকা থেকে সরানো হয়েছে।",
  "volunteer-invalid": "স্বেচ্ছাসেবীর তথ্য ঠিকমতো দেওয়া হয়নি — নাম ও ভূমিকা আবশ্যক।",
  "announcement-saved": "ঘোষণা সংরক্ষিত হয়েছে। নির্ধারিত সময়ের আগে এটি পাবলিকভাবে দেখাবে না।",
  "announcement-removed": "ঘোষণা সরানো হয়েছে।",
  "announcement-invalid": "ঘোষণা সংরক্ষণ হয়নি — শিরোনাম, বিবরণ ও সময় ঠিক আছে কি না দেখুন।",
  "logo-saved": "পৃষ্ঠপোষকের লোগো সংরক্ষিত হয়েছে।",
  "logo-invalid": "লোগো সংরক্ষণ হয়নি — PNG/JPG/WebP ছবি (সর্বোচ্চ ২ MB) অথবা সঠিক https লিংক দিন।",
  "campaign-saved": "ক্যাম্পেইন সংরক্ষিত হয়েছে।",
  "sponsor-saved": "পৃষ্ঠপোষকের তথ্য সংরক্ষিত হয়েছে।",
};

export function noticeMessageBn(code: string | null | undefined): string | null {
  if (!code) return null;
  return NOTICE_MESSAGES_BN[code] ?? null;
}

/* ------------------------------------------------------------------ */
/* QR / manual mosque code parsing                                     */
/* ------------------------------------------------------------------ */

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,119}$/;

/**
 * Parse a scanned QR payload or a manually typed code into a mosque slug.
 * Accepts the mosque QR URL (…/checkin?mosque=<slug>&source=qr), an
 * "RF:<slug>" code, or the bare slug printed on the QR card. Anything
 * else (foreign URLs, personal data, free text) returns null.
 */
export function parseMosqueQrCode(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 500) return null;
  if (SLUG_RE.test(text)) return text;
  const prefixed = /^rf:([a-z0-9][a-z0-9-]{1,119})$/i.exec(text);
  if (prefixed?.[1]) return prefixed[1].toLowerCase();
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.pathname.endsWith("/checkin")) return null;
    const slug = url.searchParams.get("mosque")?.trim().toLowerCase() ?? "";
    return SLUG_RE.test(slug) ? slug : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Verified attendance (aggregate counts only)                         */
/* ------------------------------------------------------------------ */

export const PARTICIPANT_GROUPS: ParticipantGroup[] = [
  "teen",
  "youth",
  "adult",
  "guardian",
  "child_with_guardian",
];

const countSchema = z.number().int("সংখ্যা পূর্ণ হতে হবে").min(0).max(10000, "সংখ্যা অস্বাভাবিকভাবে বড়");

export interface VerifiedCounts {
  teen: number;
  youth: number;
  adult: number;
  guardian: number;
  /** Aggregate only — no child identity is ever collected. */
  child_with_guardian: number;
}

export function totalVerifiedCount(counts: VerifiedCounts): number {
  return PARTICIPANT_GROUPS.reduce((sum, group) => sum + counts[group], 0);
}

export const verifiedAttendanceSchema = z
  .object({
    mosqueId: z.string().uuid(),
    prayerDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    source: z.enum(["qr", "manual"]),
    code: z.string().trim().min(2).max(500),
    counts: z.object({
      teen: countSchema,
      youth: countSchema,
      adult: countSchema,
      guardian: countSchema,
      child_with_guardian: countSchema,
    }),
  })
  .refine((value) => totalVerifiedCount(value.counts) > 0, {
    message: "অন্তত একজন উপস্থিতির সংখ্যা দিন",
  });

export type VerifiedAttendanceInput = z.infer<typeof verifiedAttendanceSchema>;

/**
 * Verified attendance may be confirmed for today or corrected within
 * the last 7 days (Asia/Dhaka), never for a future date.
 */
export function isConfirmablePrayerDate(prayerDate: string, todayIso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(prayerDate)) return false;
  const date = new Date(`${prayerDate}T00:00:00Z`).getTime();
  const today = new Date(`${todayIso}T00:00:00Z`).getTime();
  if (Number.isNaN(date) || Number.isNaN(today)) return false;
  const diffDays = Math.round((today - date) / 86400000);
  return diffDays >= 0 && diffDays <= 7;
}

export interface VerifiedAttendanceRow {
  mosque_id: string;
  prayer_date: string;
  teen_count: number;
  youth_count: number;
  adult_count: number;
  guardian_count: number;
  child_with_guardian_count: number;
}

export function verifiedRowTotal(row: VerifiedAttendanceRow): number {
  return (
    row.teen_count +
    row.youth_count +
    row.adult_count +
    row.guardian_count +
    row.child_with_guardian_count
  );
}

export interface VerifiedAttendanceSummary {
  /** Null when the table is unavailable (migration pending) — never a fake 0. */
  todayTotal: number | null;
  allTimeTotal: number | null;
  byMosqueToday: Map<string, number>;
  dailyTotals: { prayer_date: string; count: number }[];
}

/**
 * Shape verified-attendance rows. This metric stands alone; callers must
 * label it "মসজিদ-যাচাইকৃত" and never merge it with self-reported counts.
 */
export function shapeVerifiedAttendance(
  rows: VerifiedAttendanceRow[] | null,
  todayIso: string
): VerifiedAttendanceSummary {
  if (rows === null) {
    return { todayTotal: null, allTimeTotal: null, byMosqueToday: new Map(), dailyTotals: [] };
  }
  const byMosqueToday = new Map<string, number>();
  const daily = new Map<string, number>();
  let todayTotal = 0;
  let allTimeTotal = 0;
  for (const row of rows) {
    const total = verifiedRowTotal(row);
    allTimeTotal += total;
    daily.set(row.prayer_date, (daily.get(row.prayer_date) ?? 0) + total);
    if (row.prayer_date === todayIso) {
      todayTotal += total;
      byMosqueToday.set(row.mosque_id, (byMosqueToday.get(row.mosque_id) ?? 0) + total);
    }
  }
  return {
    todayTotal,
    allTimeTotal,
    byMosqueToday,
    dailyTotals: [...daily.entries()].map(([prayer_date, count]) => ({ prayer_date, count })),
  };
}

/* ------------------------------------------------------------------ */
/* Announcement scheduling                                             */
/* ------------------------------------------------------------------ */

export interface SchedulableAnnouncement {
  id: string;
  title: string;
  body: string;
  scheduled_at: string;
  is_active: boolean;
  created_at: string;
}

/** An announcement is public only when active AND its scheduled time is due. */
export function isAnnouncementDue(
  announcement: Pick<SchedulableAnnouncement, "scheduled_at" | "is_active">,
  now: Date
): boolean {
  if (!announcement.is_active) return false;
  const at = new Date(announcement.scheduled_at).getTime();
  return Number.isFinite(at) && at <= now.getTime();
}

export function filterDueAnnouncements<T extends SchedulableAnnouncement>(
  announcements: T[],
  now: Date
): T[] {
  return announcements
    .filter((item) => isAnnouncementDue(item, now))
    .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at));
}

/** Campaign banner due check: no scheduled_at means publish immediately. */
export function isCampaignDue(scheduledAt: string | null | undefined, now: Date): boolean {
  if (!scheduledAt) return true;
  const at = new Date(scheduledAt).getTime();
  return Number.isFinite(at) && at <= now.getTime();
}

/**
 * Convert an admin's datetime-local value (Asia/Dhaka wall time, UTC+6,
 * no DST) to a UTC ISO string. Returns null for empty/invalid input.
 */
export function dhakaLocalToIso(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  const utc = Date.UTC(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h) - 6,
    Number(mi),
    Number(s ?? 0)
  );
  const date = new Date(utc);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** UTC ISO -> datetime-local value in Asia/Dhaka wall time (for form defaults). */
export function isoToDhakaLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const dhaka = new Date(date.getTime() + 6 * 60 * 60 * 1000);
  return dhaka.toISOString().slice(0, 16);
}

export const announcementInputSchema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(2000),
  scheduledAtIso: z.string().datetime(),
  isActive: z.boolean(),
});
export type AnnouncementInput = z.infer<typeof announcementInputSchema>;

/* ------------------------------------------------------------------ */
/* Volunteers                                                          */
/* ------------------------------------------------------------------ */

export const volunteerInputSchema = z.object({
  mosqueId: z.string().uuid().nullable(),
  name: z.string().trim().min(2).max(120),
  roleLabel: z.string().trim().min(2).max(80),
  // Adult organizer contact, private: admin panels only, never public.
  contactPrivate: z.string().trim().max(120).nullable(),
});
export type VolunteerInput = z.infer<typeof volunteerInputSchema>;

export interface Volunteer {
  id: string;
  mosque_id: string | null;
  name: string;
  role_label: string;
  contact_private: string | null;
  is_active: boolean;
  created_at: string;
}

/* ------------------------------------------------------------------ */
/* Sponsor logo                                                        */
/* ------------------------------------------------------------------ */

export const SPONSOR_LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const SPONSOR_LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/** Validated logo URL: https only, no embedded credentials, bounded length. */
export function validateSponsorLogoUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  if (text.length > 500) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function sponsorLogoFileError(file: { type: string; size: number }): string | null {
  if (!(file.type in SPONSOR_LOGO_TYPES)) return "logo-invalid";
  if (file.size <= 0 || file.size > SPONSOR_LOGO_MAX_BYTES) return "logo-invalid";
  return null;
}

/* ------------------------------------------------------------------ */
/* Campaign calendar                                                   */
/* ------------------------------------------------------------------ */

export interface CampaignDay {
  date: string;
  dayNumber: number;
  weekdayBn: string;
  state: "past" | "today" | "future";
}

const WEEKDAY_BN_FULL = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];

/**
 * Build the campaign calendar from the campaigns table dates. Returns []
 * when dates are missing/invalid — the UI then says so honestly instead
 * of inventing a schedule. Capped at 366 days.
 */
export function buildCampaignCalendar(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
  todayIso: string
): CampaignDay[] {
  if (!startDate || !endDate) return [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return [];
  const days: CampaignDay[] = [];
  const cursor = new Date(start);
  while (cursor <= end && days.length < 366) {
    const date = cursor.toISOString().slice(0, 10);
    days.push({
      date,
      dayNumber: days.length + 1,
      weekdayBn: WEEKDAY_BN_FULL[cursor.getUTCDay()] ?? "",
      state: date < todayIso ? "past" : date === todayIso ? "today" : "future",
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function dhakaTodayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(now);
}

/* ------------------------------------------------------------------ */
/* PDF report shaping + bytes                                          */
/* ------------------------------------------------------------------ */

export interface PdfReportInput {
  generatedAtIso: string;
  totalPledges: number;
  childPledgeCount: number;
  todayCheckinsSelfReported: number;
  /** Null = verified table unavailable (migration pending), shown honestly. */
  todayVerifiedAttendance: number | null;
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
  districtName: (code: string) => string;
}

export interface PdfReportSection {
  heading: string;
  lines: string[];
}

function suppressedText(value: number | null): string {
  return value === null ? "<৫ (গোপন)" : toBanglaDigits(value);
}

/**
 * Shape real admin aggregates into printable Bangla report sections.
 * Self-reported and verified figures stay on separate, labelled lines;
 * small counts are suppressed; no individual or child rows exist here.
 */
export function buildPdfReportSections(input: PdfReportInput): PdfReportSection[] {
  const generated = new Date(input.generatedAtIso).toLocaleString("bn-BD", {
    timeZone: "Asia/Dhaka",
  });
  const sections: PdfReportSection[] = [
    {
      heading: "সারসংক্ষেপ (সমষ্টিগত হিসাব)",
      lines: [
        `প্রতিবেদন তৈরি: ${generated} (Asia/Dhaka)`,
        `মোট অঙ্গীকার: ${toBanglaDigits(input.totalPledges)}`,
        `শিশু অঙ্গীকার (শুধু সমষ্টিগত সংখ্যা): ${suppressedText(suppressSmallCount(input.childPledgeCount))}`,
        `আজকের চেক-ইন — স্ব-প্রতিবেদিত (যাচাইকৃত হাজিরা নয়): ${toBanglaDigits(input.todayCheckinsSelfReported)}`,
        input.todayVerifiedAttendance === null
          ? "আজকের মসজিদ-যাচাইকৃত হাজিরা: এখনো পাওয়া যাচ্ছে না (migration বাকি)"
          : `আজকের মসজিদ-যাচাইকৃত হাজিরা (আলাদা হিসাব): ${suppressedText(suppressSmallCount(input.todayVerifiedAttendance))}`,
        `যাচাইকৃত ও সক্রিয় মসজিদ: ${toBanglaDigits(input.verifiedMosques)}`,
        `যাচাই অপেক্ষমাণ মসজিদ: ${toBanglaDigits(input.pendingMosques)}`,
        "স্ব-প্রতিবেদিত ও যাচাইকৃত হিসাব কখনো একসঙ্গে যোগ করা হয় না। ৫-এর কম সংখ্যা গোপন রাখা হয়।",
      ],
    },
  ];
  if (input.districtStats.length > 0) {
    sections.push({
      heading: "জেলাভিত্তিক অংশগ্রহণ",
      lines: input.districtStats.map(
        (row) =>
          `${input.districtName(row.district_code)} — অঙ্গীকার (শিশু বাদে): ${suppressedText(row.pledges)} · আজকের স্ব-প্রতিবেদিত চেক-ইন: ${suppressedText(row.todayCheckins)}`
      ),
    });
  }
  if (input.mosques.length > 0) {
    sections.push({
      heading: "মসজিদ তালিকা",
      lines: input.mosques.map(
        (mosque) =>
          `${mosque.name_bn} — ${input.districtName(mosque.district_code)}/${mosque.upazila_code} · ${mosque.verification_status}${mosque.is_active ? " · সক্রিয়" : " · নিষ্ক্রিয়"}`
      ),
    });
  }
  return sections;
}

export interface PdfJpegPage {
  jpeg: Uint8Array;
  width: number;
  height: number;
}

/**
 * Assemble a minimal, valid multi-page PDF embedding JPEG page images
 * (rendered client-side on canvas so Bangla shaping is correct). No
 * external dependency; xref offsets are computed exactly.
 */
export function buildPdfFromJpegPages(pages: PdfJpegPage[]): Uint8Array {
  if (pages.length === 0) throw new Error("PDF-এর জন্য অন্তত একটি পৃষ্ঠা লাগবে");
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: Uint8Array | string) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  const beginObject = (id: number) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
  };

  // Object plan: 1 catalog, 2 pages, then per page: page, content, image.
  const pageObjectId = (index: number) => 3 + index * 3;
  const contentObjectId = (index: number) => 4 + index * 3;
  const imageObjectId = (index: number) => 5 + index * 3;
  const objectCount = 2 + pages.length * 3;

  push("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  beginObject(1);
  push("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  beginObject(2);
  push(
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageObjectId(i)} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`
  );
  pages.forEach((page, index) => {
    // A4 at 72dpi points, image scaled to fit.
    const pageWidth = 595;
    const pageHeight = 842;
    beginObject(pageObjectId(index));
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
        `/Resources << /XObject << /Im${index} ${imageObjectId(index)} 0 R >> >> ` +
        `/Contents ${contentObjectId(index)} 0 R >>\nendobj\n`
    );
    const content = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im${index} Do Q\n`;
    beginObject(contentObjectId(index));
    push(`<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);
    beginObject(imageObjectId(index));
    push(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>\nstream\n`
    );
    push(page.jpeg);
    push("\nendstream\nendobj\n");
  });

  const xrefOffset = length;
  let xref = `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= objectCount; id += 1) {
    xref += `${String(offsets[id] ?? 0).padStart(10, "0")} 00000 n \n`;
  }
  push(xref);
  push(`trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let cursor = 0;
  for (const chunk of chunks) {
    out.set(chunk, cursor);
    cursor += chunk.length;
  }
  return out;
}
