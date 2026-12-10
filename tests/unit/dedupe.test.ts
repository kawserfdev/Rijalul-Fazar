// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  assertValidClientToken,
  computeDailyDedupeHash,
  getDhakaDateString,
} from "@/lib/security/dedupe";

const ORIGINAL_ENV = { ...process.env };
const TEST_SALT_A = "server-dedupe-salt-alpha-0123456789abcdef";
const TEST_SALT_B = "server-dedupe-salt-bravo-fedcba9876543210";
const VALID_TOKEN = "anon-client-token-0123456789abcdef";

describe("HMAC deduplication utility (src/lib/security/dedupe.ts)", () => {
  beforeEach(() => {
    process.env.CHECKIN_DEDUPE_SALT = TEST_SALT_A;
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("enforces server-only import guard at module start", () => {
    const source = readFileSync(path.resolve(process.cwd(), "src/lib/security/dedupe.ts"), "utf8");
    expect(source.startsWith('import "server-only";')).toBe(true);
  });

  it("derives explicit YYYY-MM-DD in Asia/Dhaka across UTC midnight rollover", () => {
    // 2026-12-06T17:59:59Z is 2026-12-06 23:59:59 in Asia/Dhaka (UTC+6)
    expect(getDhakaDateString(new Date("2026-12-06T17:59:59Z"))).toBe("2026-12-06");
    // 2026-12-06T18:00:00Z is 2026-12-07 00:00:00 in Asia/Dhaka (UTC+6)
    expect(getDhakaDateString(new Date("2026-12-06T18:00:00Z"))).toBe("2026-12-07");
  });

  it("rejects invalid Date inputs", () => {
    expect(() => getDhakaDateString(new Date("invalid"))).toThrow(/Invalid date/);
    expect(() =>
      computeDailyDedupeHash({
        scope: "checkin",
        clientToken: VALID_TOKEN,
        date: new Date("not-a-date"),
      })
    ).toThrow(/Invalid date/);
  });

  it("rejects tokens with leading, trailing, or internal whitespace without echoing them", () => {
    const sentinelLeading = ` ${VALID_TOKEN}`;
    const sentinelTrailing = `${VALID_TOKEN} `;
    const sentinelShort = "SHORT_TOKEN_99";

    for (const badToken of [
      sentinelLeading,
      sentinelTrailing,
      sentinelShort,
      "bad token spaces 1234",
    ]) {
      let message = "";
      try {
        assertValidClientToken(badToken);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }

      expect(message).toMatch(/Invalid client token/);
      expect(message).not.toContain(badToken.trim());
    }
  });

  it("produces deterministic 64-char hex HMACs separated by scope, date, token, and salt", () => {
    const day1 = new Date("2026-12-06T00:00:00Z");
    const day2 = new Date("2026-12-07T00:00:00Z");

    const hash1 = computeDailyDedupeHash({
      scope: "checkin",
      clientToken: VALID_TOKEN,
      date: day1,
    });
    const hash1Repeat = computeDailyDedupeHash({
      scope: "checkin",
      clientToken: VALID_TOKEN,
      date: day1,
    });
    const hashPledge = computeDailyDedupeHash({
      scope: "pledge",
      clientToken: VALID_TOKEN,
      date: day1,
    });
    const hashDay2 = computeDailyDedupeHash({
      scope: "checkin",
      clientToken: VALID_TOKEN,
      date: day2,
    });

    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash1).toBe(hash1Repeat);
    expect(hash1).not.toBe(hashPledge);
    expect(hash1).not.toBe(hashDay2);

    process.env.CHECKIN_DEDUPE_SALT = TEST_SALT_B;
    const hashDifferentSalt = computeDailyDedupeHash({
      scope: "checkin",
      clientToken: VALID_TOKEN,
      date: day1,
    });
    expect(hash1).not.toBe(hashDifferentSalt);
  });

  it("fails safely without leaking CHECKIN_DEDUPE_SALT when salt is invalid", () => {
    const shortSalt = "SENTINEL_TOO_SHORT_SALT";
    process.env.CHECKIN_DEDUPE_SALT = shortSalt;

    let message = "";
    try {
      computeDailyDedupeHash({ scope: "pledge", clientToken: VALID_TOKEN });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toContain("CHECKIN_DEDUPE_SALT");
    expect(message).not.toContain(shortSalt);
  });
});
