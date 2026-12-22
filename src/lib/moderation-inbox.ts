/**
 * Moderation inbox pure helpers (Module 10). Reports, mosque edit
 * suggestions and safety escalations land pending; a Super Admin reviews
 * or dismisses them. Nothing here publishes anything automatically, and
 * no child personal data is ever part of these rows by design.
 */
export type ModerationTable = "content_reports" | "mosque_edit_suggestions" | "safety_escalations";

export type ModerationDecision = "reviewed" | "dismissed";

export interface ModerationItem {
  id: string;
  table: ModerationTable;
  kindLabel: string;
  title: string;
  detail: string;
  createdAt: string;
}

export const MODERATION_TABLES: ModerationTable[] = [
  "content_reports",
  "mosque_edit_suggestions",
  "safety_escalations",
];

export function isModerationTable(value: string): value is ModerationTable {
  return (MODERATION_TABLES as string[]).includes(value);
}

export function isModerationDecision(value: string): value is ModerationDecision {
  return value === "reviewed" || value === "dismissed";
}

const REASON_LABELS: Record<string, string> = {
  wrong_info: "ভুল তথ্য",
  inappropriate: "অনুপযুক্ত",
  privacy: "গোপনীয়তা",
  other: "অন্যান্য",
  unsafe_practice: "অনিরাপদ চর্চা",
  privacy_concern: "গোপনীয়তা উদ্বেগ",
  organizer_conduct: "সংগঠকের আচরণ",
  name: "নাম",
  area: "এলাকা",
  jamaat_time: "জামাতের সময়",
};

export function moderationReasonLabel(code: string): string {
  return REASON_LABELS[code] ?? code;
}

export function shapeModerationItem(
  table: ModerationTable,
  row: Record<string, unknown>
): ModerationItem {
  const id = String(row.id ?? "");
  const createdAt = String(row.created_at ?? "");
  if (table === "content_reports") {
    return {
      id,
      table,
      kindLabel: "ওয়াল রিপোর্ট",
      title: `অঙ্গীকার #${String(row.serial_number ?? "")} · ${moderationReasonLabel(String(row.reason ?? ""))}`,
      detail: String(row.note ?? "কোনো নোট নেই।"),
      createdAt,
    };
  }
  if (table === "mosque_edit_suggestions") {
    return {
      id,
      table,
      kindLabel: "মসজিদ সংশোধন প্রস্তাব",
      title: `${String(row.mosque_slug ?? "")} · ${moderationReasonLabel(String(row.field ?? ""))}`,
      detail: String(row.suggestion ?? ""),
      createdAt,
    };
  }
  return {
    id,
    table,
    kindLabel: "নিরাপত্তা অভিযোগ",
    title: `${moderationReasonLabel(String(row.category ?? ""))}${row.mosque_name ? ` · ${String(row.mosque_name)}` : ""}`,
    detail: String(row.details ?? ""),
    createdAt,
  };
}
