const STORAGE_KEY = "rijalul-fajr-client-token";

/**
 * Anonymous per-browser token used only for best-effort daily dedupe.
 * It is not an identity credential and carries no personal information.
 * The server hashes it (HMAC) before storage; the raw value is never stored
 * server-side.
 */
export function getOrCreateClientToken(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{16,128}$/.test(existing)) {
      return existing;
    }
    const token = window.crypto.randomUUID();
    window.localStorage.setItem(STORAGE_KEY, token);
    return token;
  } catch {
    return window.crypto.randomUUID();
  }
}
