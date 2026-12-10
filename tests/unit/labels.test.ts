// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  containsObviousPiiPattern,
  isPresetAllowedForGroup,
  PARTICIPANT_GROUP_ALLOWED_PRESETS,
  resolveSafePledgeLabel,
  SAFE_PLEDGE_LABEL_PRESETS,
} from "@/lib/validation/labels";

describe("privacy-safe display labels (src/lib/validation/labels.ts)", () => {
  describe("preset-to-participant-group compatibility", () => {
    it("disallows all presets for child_with_guardian", () => {
      expect(PARTICIPANT_GROUP_ALLOWED_PRESETS.child_with_guardian).toEqual([]);
      for (const preset of Object.keys(
        SAFE_PLEDGE_LABEL_PRESETS
      ) as (keyof typeof SAFE_PLEDGE_LABEL_PRESETS)[]) {
        expect(isPresetAllowedForGroup("child_with_guardian", preset)).toBe(false);
        expect(resolveSafePledgeLabel("child_with_guardian", preset, true)).toBeNull();
      }
    });

    it("allows compatible presets for teen, youth, adult, and guardian", () => {
      expect(isPresetAllowedForGroup("teen", "teen_worshipper")).toBe(true);
      expect(isPresetAllowedForGroup("youth", "mosque_youth")).toBe(true);
      expect(isPresetAllowedForGroup("adult", "fajr_traveler")).toBe(true);
      expect(isPresetAllowedForGroup("guardian", "caring_guardian")).toBe(true);

      expect(resolveSafePledgeLabel("teen", "teen_worshipper", true)).toBe("কিশোর মুসল্লি");
      expect(resolveSafePledgeLabel("youth", "mosque_youth", true)).toBe("মসজিদমুখী তরুণ");
      expect(resolveSafePledgeLabel("guardian", "caring_guardian", true)).toBe("সচেতন অভিভাবক");
    });

    it("rejects semantically misleading group/preset combinations", () => {
      expect(isPresetAllowedForGroup("adult", "teen_worshipper")).toBe(false);
      expect(isPresetAllowedForGroup("adult", "mosque_youth")).toBe(false);
      expect(isPresetAllowedForGroup("adult", "caring_guardian")).toBe(false);
      expect(isPresetAllowedForGroup("teen", "caring_guardian")).toBe(false);
      expect(isPresetAllowedForGroup("youth", "teen_worshipper")).toBe(false);
      expect(isPresetAllowedForGroup("guardian", "mosque_youth")).toBe(false);

      expect(resolveSafePledgeLabel("adult", "teen_worshipper", true)).toBeNull();
    });

    it("returns null when public wall visibility is false", () => {
      expect(resolveSafePledgeLabel("adult", "fajr_traveler", false)).toBeNull();
      expect(resolveSafePledgeLabel("guardian", "caring_guardian", false)).toBeNull();
    });
  });

  describe("defense-in-depth obvious PII pattern detector", () => {
    it("accepts all curated apolitical Bangla presets", () => {
      for (const label of Object.values(SAFE_PLEDGE_LABEL_PRESETS)) {
        expect(containsObviousPiiPattern(label)).toBe(false);
      }
    });

    it("flags ASCII and Bengali numerals including Bangladesh phone numbers", () => {
      expect(containsObviousPiiPattern("01712345678")).toBe(true);
      expect(containsObviousPiiPattern("+880-1712-345678")).toBe(true);
      expect(containsObviousPiiPattern("০১৭১২৩৪৫৬৭৮")).toBe(true);
      expect(containsObviousPiiPattern("০১৮১১-২২৩৩৪৪")).toBe(true);
      expect(containsObviousPiiPattern("ফজরের সাথী ৫")).toBe(true);
      expect(containsObviousPiiPattern("Fajr 7")).toBe(true);
      expect(containsObviousPiiPattern("0\u200B1712345678")).toBe(true);
    });

    it("flags emails, URLs, domains, control characters, and HTML tags", () => {
      expect(containsObviousPiiPattern("user@example.com")).toBe(true);
      expect(containsObviousPiiPattern("https://example.com")).toBe(true);
      expect(containsObviousPiiPattern("www.example.org")).toBe(true);
      expect(containsObviousPiiPattern("wa.me/contact")).toBe(true);
      expect(containsObviousPiiPattern("<script>alert(1)</script>")).toBe(true);
      expect(containsObviousPiiPattern("line1\nline2")).toBe(true);
    });
  });
});
