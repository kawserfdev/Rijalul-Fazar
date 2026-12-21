/**
 * Phase 3 pure helpers: Wake-Up Chain invites + mosque QR check-in.
 *
 * Privacy rules encoded here:
 * - Wake-Up invites carry NO personal data: no names, phone numbers, or
 *   contacts are collected or embedded in the link.
 * - A QR scan is NEVER verified attendance. QR check-ins are
 *   self-reported, exactly like web check-ins, and labelled as such.
 * - Aggregates only; no individual (and never child) tracking.
 */

export const QR_NOT_VERIFIED_BN =
  "QR স্ক্যান যাচাইকৃত হাজিরা নয় — এটি স্ব-প্রতিবেদিত চেক-ইন হিসেবেই গণনা হয়।";

const MOSQUE_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,119}$/;

export function isValidMosqueSlug(slug: string): boolean {
  return MOSQUE_SLUG_REGEX.test(slug);
}

function normalizeOrigin(origin: string): string {
  return origin.replace(/\/+$/, "");
}

/** Shareable Wake-Up Chain invite link (no personal data embedded). */
export function buildWakeUpInviteUrl(origin: string): string {
  return `${normalizeOrigin(origin)}/wake-up`;
}

/** Ready-to-share Bangla invite text for WhatsApp/Messenger/SMS. */
export function buildWakeUpInviteText(origin: string): string {
  return [
    "আসসালামু আলাইকুম! 🌅",
    "আমি রিজালুল ফজরের ৪০ দিনের ফজর অঙ্গীকারে যোগ দিচ্ছি।",
    "আপনিও যোগ দিন, আর ফজরে একে অপরকে জাগিয়ে তুলি — এটাই আমাদের জাগরণ শৃঙ্খল।",
    `যোগ দিতে: ${buildWakeUpInviteUrl(origin)}`,
    "শিশুরা অভিভাবকের সঙ্গে মসজিদে যাবে, ইনশাআল্লাহ।",
  ].join("\n");
}

/** Mosque QR target: check-in page prefilled with the mosque slug. */
export function buildMosqueQrUrl(origin: string, slug: string): string {
  return `${normalizeOrigin(origin)}/checkin?mosque=${encodeURIComponent(slug)}&source=qr`;
}

export interface QrMosqueAggregate {
  mosqueId: string;
  total: number;
  today: number;
}

/** Shape anonymous QR event rows into per-mosque aggregates. */
export function shapeQrAggregates(
  rows: { mosque_id: string; prayer_date: string }[],
  today: string
): { byMosque: QrMosqueAggregate[]; total: number; today: number } {
  const map = new Map<string, QrMosqueAggregate>();
  let todayCount = 0;
  for (const row of rows) {
    const entry = map.get(row.mosque_id) ?? { mosqueId: row.mosque_id, total: 0, today: 0 };
    entry.total += 1;
    if (row.prayer_date === today) {
      entry.today += 1;
      todayCount += 1;
    }
    map.set(row.mosque_id, entry);
  }
  return {
    byMosque: [...map.values()].sort((a, b) => b.total - a.total),
    total: rows.length,
    today: todayCount,
  };
}
