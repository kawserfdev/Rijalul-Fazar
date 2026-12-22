import { describe, expect, it } from "vitest";
import { DEFAULT_PRIVACY_SETTINGS, parsePrivacySettings } from "@/lib/privacy-settings";

describe("privacy settings", () => {
  it("defaults when nothing stored", () => {
    expect(parsePrivacySettings(null)).toEqual(DEFAULT_PRIVACY_SETTINGS);
  });
  it("parses stored toggles and ignores junk", () => {
    expect(
      parsePrivacySettings('{"showLabelOnDevice":false,"sharePrompts":true,"extra":1}')
    ).toEqual({ showLabelOnDevice: false, fajrReminderNote: true, sharePrompts: true });
    expect(parsePrivacySettings("not json")).toEqual(DEFAULT_PRIVACY_SETTINGS);
  });
});
