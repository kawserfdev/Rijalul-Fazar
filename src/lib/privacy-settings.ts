/**
 * Device-local privacy preferences for /my (Module 2).
 * Honest scope: these toggles live only in this browser. They never
 * change server data, never publish anything, and child data is never
 * involved — a child's label/serial is always private regardless.
 */
export interface PrivacySettings {
  /** Show my preset label on my own device views (device only). */
  showLabelOnDevice: boolean;
  /** Gentle Fajr reminder note shown on /my (device only, no push). */
  fajrReminderNote: boolean;
  /** Allow share-card download prompts on this device. */
  sharePrompts: boolean;
}

export const PRIVACY_SETTINGS_KEY = "rijalul-fajr:privacy-settings:v1";

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  showLabelOnDevice: true,
  fajrReminderNote: true,
  sharePrompts: false,
};

export function parsePrivacySettings(raw: string | null): PrivacySettings {
  if (!raw) return { ...DEFAULT_PRIVACY_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<PrivacySettings>;
    return {
      showLabelOnDevice: parsed.showLabelOnDevice !== false,
      fajrReminderNote: parsed.fajrReminderNote !== false,
      sharePrompts: parsed.sharePrompts === true,
    };
  } catch {
    return { ...DEFAULT_PRIVACY_SETTINGS };
  }
}

export function loadPrivacySettings(): PrivacySettings {
  try {
    return parsePrivacySettings(window.localStorage.getItem(PRIVACY_SETTINGS_KEY));
  } catch {
    return { ...DEFAULT_PRIVACY_SETTINGS };
  }
}

export function savePrivacySettings(settings: PrivacySettings): void {
  try {
    window.localStorage.setItem(PRIVACY_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable — preference simply does not persist.
  }
}
