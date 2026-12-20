import "server-only";
import { createHmac } from "node:crypto";
import { getCheckinDedupeSalt } from "@/lib/env.server";

export type DedupeScope = "pledge" | "checkin";

export interface ComputeDailyDedupeHashInput {
  readonly scope: DedupeScope;
  readonly clientToken: string;
  readonly date?: Date;
}

const CLIENT_TOKEN_REGEX = /^[A-Za-z0-9_-]{16,128}$/;

const DHAKA_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Derives an explicit `YYYY-MM-DD` date string in the `Asia/Dhaka` timezone
 * using `Intl.DateTimeFormat(...).formatToParts()`.
 */
export function getDhakaDateString(date: Date = new Date()): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new Error("Invalid date input for Asia/Dhaka date calculation.");
  }

  const parts = DHAKA_DATE_FORMATTER.formatToParts(date);
  let year: string | undefined;
  let month: string | undefined;
  let day: string | undefined;

  for (const part of parts) {
    if (part.type === "year") {
      year = part.value;
    } else if (part.type === "month") {
      month = part.value;
    } else if (part.type === "day") {
      day = part.value;
    }
  }

  if (!year || !month || !day) {
    throw new Error("Failed to derive Asia/Dhaka date components.");
  }

  return `${year}-${month}-${day}`;
}

/**
 * Validates an anonymous client token strictly.
 * Rejects leading, trailing, or internal whitespace rather than silently trimming.
 * Never echoes the raw token value in error messages.
 */
export function assertValidClientToken(clientToken: string): string {
  if (typeof clientToken !== "string" || clientToken !== clientToken.trim()) {
    throw new Error("Invalid client token: surrounding whitespace is not permitted.");
  }

  if (!CLIENT_TOKEN_REGEX.test(clientToken)) {
    throw new Error("Invalid client token format.");
  }

  return clientToken;
}

/**
 * Computes a daily, scope-separated HMAC-SHA256 deduplication hash (64-char lowercase hex)
 * using the server-only `CHECKIN_DEDUPE_SALT` and `Asia/Dhaka` calendar date.
 *
 * SECURITY & THREAT-MODEL LIMITATION:
 * Anonymous client-generated tokens provide best-effort deduplication against accidental
 * double-submissions and casual repeats only. They do NOT provide reliable identity
 * verification or strong anti-abuse protection. Never log or expose the raw token,
 * salt, or generated hash in public responses.
 */
export function computeDailyDedupeHash({
  scope,
  clientToken,
  date = new Date(),
}: ComputeDailyDedupeHashInput): string {
  if (scope !== "pledge" && scope !== "checkin") {
    throw new Error("Invalid deduplication scope.");
  }

  const validToken = assertValidClientToken(clientToken);
  const dhakaDate = getDhakaDateString(date);
  const salt = getCheckinDedupeSalt();

  return createHmac("sha256", salt).update(`v1|${scope}|${dhakaDate}|${validToken}`).digest("hex");
}

const RATE_LIMIT_SCOPE_REGEX = /^[a-z][a-z0-9_]{2,39}$/;

export interface ComputeRateLimitKeyHashInput {
  readonly scope: string;
  /** Raw client key material (client token, organizer contact, or IP). Never stored or logged. */
  readonly keyMaterial: string;
}

/**
 * Computes a scope-separated HMAC-SHA256 rate-limit key hash (64-char
 * lowercase hex) using the server-only `CHECKIN_DEDUPE_SALT`. Only this hash
 * is sent to the distributed rate-limit RPC and stored in PostgreSQL; raw
 * client tokens, contacts, and IP addresses never leave the server process
 * and must never be logged.
 */
export function computeRateLimitKeyHash({
  scope,
  keyMaterial,
}: ComputeRateLimitKeyHashInput): string {
  if (!RATE_LIMIT_SCOPE_REGEX.test(scope)) {
    throw new Error("Invalid rate-limit scope.");
  }
  if (
    typeof keyMaterial !== "string" ||
    keyMaterial.length === 0 ||
    keyMaterial.length > 512 ||
    keyMaterial !== keyMaterial.trim()
  ) {
    throw new Error("Invalid rate-limit key material.");
  }

  const salt = getCheckinDedupeSalt();
  return createHmac("sha256", salt).update(`v1|rate-limit|${scope}|${keyMaterial}`).digest("hex");
}
