/**
 * Parent safety checklist (Module 9). Device-local only: ticks live in
 * this browser, never sent to the server, and hold no child data —
 * just which habits the family has put in place.
 */

export const SAFETY_CHECKLIST_KEY = "rijalul-fajr:safety-checklist:v1";

export const SAFETY_CHECKLIST_ITEMS = [
  { id: "guardian-accompanies", label: "শিশু সবসময় অভিভাবকের সঙ্গে মসজিদে যায় ও ফেরে" },
  { id: "early-sleep", label: "ইশার পর তাড়াতাড়ি ঘুমানোর অভ্যাস গড়ে উঠেছে" },
  { id: "lit-path", label: "পরিচিত ও আলোকিত পথ দিয়ে যাতায়াত হয়" },
  { id: "rotation", label: "প্রতিবেশী পরিবারগুলোর সঙ্গে পালাক্রমে দায়িত্ব ভাগ করা আছে" },
  { id: "mosque-known", label: "মসজিদ কমিটি ও ইমাম সাহেব শিশু সুরক্ষার নির্দেশনা জানেন" },
  { id: "no-photo", label: "শিশুর ছবি তোলা বা প্রকাশ করা হয় না — সবাই জানে" },
  { id: "tell-guardian", label: "অস্বস্তিকর কিছু হলে শিশু অভিভাবককে জানাতে জানে" },
  { id: "warm-clothes", label: "শীতের ভোরের জন্য গরম কাপড় ও টর্চ প্রস্তুত থাকে" },
] as const;

export type SafetyChecklistId = (typeof SAFETY_CHECKLIST_ITEMS)[number]["id"];

const IDS = new Set<string>(SAFETY_CHECKLIST_ITEMS.map((item) => item.id));

/** Parse stored ticks; anything unknown or corrupt is dropped. */
export function parseSafetyChecklist(raw: string | null): SafetyChecklistId[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (value): value is SafetyChecklistId => typeof value === "string" && IDS.has(value)
    );
  } catch {
    return [];
  }
}

export function toggleSafetyItem(
  current: SafetyChecklistId[],
  id: SafetyChecklistId
): SafetyChecklistId[] {
  return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
}

export function safetyProgress(done: SafetyChecklistId[]): {
  done: number;
  total: number;
  complete: boolean;
} {
  const unique = new Set(done.filter((id) => IDS.has(id)));
  return {
    done: unique.size,
    total: SAFETY_CHECKLIST_ITEMS.length,
    complete: unique.size === SAFETY_CHECKLIST_ITEMS.length,
  };
}
