/**
 * Super Admin allowlist. Emails come only from the ADMIN_EMAILS env var
 * (comma-separated). Unset/blank means nobody is an admin — fail closed.
 * No default emails are hardcoded.
 */
export function parseAdminEmails(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.length > 0 && email.includes("@"));
}

export function isAdminEmail(
  email: string | null | undefined,
  rawAllowlist: string | undefined
): boolean {
  if (!email) {
    return false;
  }
  return parseAdminEmails(rawAllowlist).includes(email.trim().toLowerCase());
}
