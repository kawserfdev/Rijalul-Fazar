import type { ParticipantGroup } from "@/types/database";

/**
 * Curated, apolitical Bangla display-label presets for non-child public pledges.
 * Arbitrary free-text public labels are disallowed to protect privacy and child safety.
 */
export const SAFE_PLEDGE_LABEL_PRESETS = {
  fajr_traveler: "ফজরের পথিক",
  dawn_companion: "ভোরের সাথী",
  teen_worshipper: "কিশোর মুসল্লি",
  mosque_youth: "মসজিদমুখী তরুণ",
  caring_guardian: "সচেতন অভিভাবক",
} as const;

export type SafePledgeLabelPresetKey = keyof typeof SAFE_PLEDGE_LABEL_PRESETS;

export const SAFE_PLEDGE_LABEL_PRESET_KEYS = [
  "fajr_traveler",
  "dawn_companion",
  "teen_worshipper",
  "mosque_youth",
  "caring_guardian",
] as const satisfies readonly SafePledgeLabelPresetKey[];

/**
 * Explicit preset-to-participant-group compatibility policy.
 * Prevents semantically misleading public labels (e.g., an adult choosing teen_worshipper)
 * and enforces zero presets for child_with_guardian.
 */
export const PARTICIPANT_GROUP_ALLOWED_PRESETS: Readonly<
  Record<ParticipantGroup, readonly SafePledgeLabelPresetKey[]>
> = {
  child_with_guardian: [],
  teen: ["fajr_traveler", "dawn_companion", "teen_worshipper"],
  youth: ["fajr_traveler", "dawn_companion", "mosque_youth"],
  adult: ["fajr_traveler", "dawn_companion"],
  guardian: ["fajr_traveler", "dawn_companion", "caring_guardian"],
};

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/g;
const BENGALI_DIGITS_REGEX = /[\u09E6-\u09EF]/g;
const ASCII_DIGIT_REGEX = /[0-9]/;
const URL_OR_DOMAIN_REGEX = /(?:https?:\/\/|www\.|\b(?:fb|t|wa)\.me\b|\.[a-z]{2,}(?:\/|\b))/i;
const CONTROL_OR_HTML_REGEX = /[\u0000-\u001F\u007F<>]/;

function normalizeForPiiInspection(input: string): string {
  return input
    .normalize("NFKC")
    .replace(ZERO_WIDTH_REGEX, "")
    .replace(BENGALI_DIGITS_REGEX, (digit) => String(digit.charCodeAt(0) - 0x09e6));
}

/**
 * Checks whether a display-label preset is permitted for the given participant group.
 */
export function isPresetAllowedForGroup(
  group: ParticipantGroup,
  preset: SafePledgeLabelPresetKey
): boolean {
  return PARTICIPANT_GROUP_ALLOWED_PRESETS[group].includes(preset);
}

/**
 * Resolves the safe Bangla display label to store for `p_display_label`.
 * Always returns `null` for `child_with_guardian` or when public wall visibility is disabled.
 */
export function resolveSafePledgeLabel(
  group: ParticipantGroup,
  preset: SafePledgeLabelPresetKey | null | undefined,
  isPublicWallVisible: boolean
): string | null {
  if (group === "child_with_guardian" || !isPublicWallVisible || !preset) {
    return null;
  }

  if (!isPresetAllowedForGroup(group, preset)) {
    return null;
  }

  return SAFE_PLEDGE_LABEL_PRESETS[preset];
}

/**
 * Defense-in-depth detector for obvious PII patterns (ASCII/Bengali numerals,
 * phone-like strings, emails/handles, URLs/domains, control chars, HTML brackets).
 *
 * IMPORTANT: Regex/pattern detection CANNOT reliably detect all personal information
 * (such as plain-text names, schools, or village addresses) and is NEVER a substitute
 * for presets-only public labels.
 */
export function containsObviousPiiPattern(text: string): boolean {
  const normalized = normalizeForPiiInspection(text);

  if (ASCII_DIGIT_REGEX.test(normalized)) {
    return true;
  }

  if (normalized.includes("@")) {
    return true;
  }

  if (URL_OR_DOMAIN_REGEX.test(normalized)) {
    return true;
  }

  if (CONTROL_OR_HTML_REGEX.test(normalized)) {
    return true;
  }

  return false;
}
