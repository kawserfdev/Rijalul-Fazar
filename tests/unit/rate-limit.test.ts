// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  assertProductionRateLimiterSafe,
  DevMemoryRateLimiter,
  type RateLimiter,
} from "@/lib/security/rate-limit";

describe("rate-limiter abstraction and DevMemoryRateLimiter (src/lib/security/rate-limit.ts)", () => {
  it("validates maxEntries on construction and fails closed on invalid runtime policies", async () => {
    expect(() => new DevMemoryRateLimiter({ maxEntries: 0 })).toThrow(/maxEntries/);
    expect(() => new DevMemoryRateLimiter({ maxEntries: -5 })).toThrow(/maxEntries/);
    expect(() => new DevMemoryRateLimiter({ maxEntries: 1.5 })).toThrow(/maxEntries/);
    expect(() => new DevMemoryRateLimiter({ maxEntries: Number.NaN })).toThrow(/maxEntries/);
    expect(() => new DevMemoryRateLimiter({ maxEntries: Number.POSITIVE_INFINITY })).toThrow(
      /maxEntries/
    );

    const limiter = new DevMemoryRateLimiter({ maxEntries: 10, now: () => 1_000 });

    const invalidPolicies = [
      { limit: 0, windowMs: 60_000 },
      { limit: -1, windowMs: 60_000 },
      { limit: 1.5, windowMs: 60_000 },
      { limit: Number.NaN, windowMs: 60_000 },
      { limit: 5, windowMs: 0 },
      { limit: 5, windowMs: -100 },
      { limit: 5, windowMs: Number.NaN },
      { limit: 5, windowMs: Number.POSITIVE_INFINITY },
    ];

    for (const policy of invalidPolicies) {
      const decision = await limiter.check("key-1", policy);
      expect(decision.allowed).toBe(false);
      expect(decision.remaining).toBe(0);
      expect(Number.isFinite(decision.retryAfterSeconds)).toBe(true);
      expect(decision.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    }

    const emptyKeyDecision = await limiter.check("", { limit: 5, windowMs: 60_000 });
    expect(emptyKeyDecision.allowed).toBe(false);
    expect(emptyKeyDecision.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("enforces exact half-open sliding-window expiry boundaries [t, t + windowMs)", async () => {
    let clock = 10_000;
    const limiter = new DevMemoryRateLimiter({ maxEntries: 10, now: () => clock });
    const policy = { limit: 2, windowMs: 5_000 };

    // t = 10_000 (allowed, remaining 1)
    expect(await limiter.check("k1", policy)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });

    // t = 11_000 (allowed, remaining 0)
    clock = 11_000;
    expect(await limiter.check("k1", policy)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    // t = 14_999 === 10_000 + 5_000 - 1 (still active -> denied, retryAfterSeconds >= 1)
    clock = 14_999;
    const justBeforeExpiry = await limiter.check("k1", policy);
    expect(justBeforeExpiry.allowed).toBe(false);
    expect(justBeforeExpiry.remaining).toBe(0);
    expect(justBeforeExpiry.retryAfterSeconds).toBe(1);

    // t = 15_000 === 10_000 + 5_000 (first timestamp expired -> allowed)
    clock = 15_000;
    expect(await limiter.check("k1", policy)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
  });

  it("fails closed on changed limit for an active key without mutating the stored policy", async () => {
    let clock = 10_000;
    const limiter = new DevMemoryRateLimiter({ maxEntries: 10, now: () => clock });
    const originalPolicy = { limit: 2, windowMs: 10_000 };

    expect(await limiter.check("k1", originalPolicy)).toEqual({
      allowed: true,
      remaining: 1,
      retryAfterSeconds: 0,
    });

    // Raising limit on an active key must fail closed
    clock = 11_000;
    const raisedLimit = await limiter.check("k1", { limit: 5, windowMs: 10_000 });
    expect(raisedLimit).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 9,
    });

    // Lowering limit on an active key must also fail closed
    clock = 12_000;
    const loweredLimit = await limiter.check("k1", { limit: 1, windowMs: 10_000 });
    expect(loweredLimit).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 8,
    });

    // Original policy remains intact and still allows the 2nd request within the original limit
    clock = 13_000;
    expect(await limiter.check("k1", originalPolicy)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    // 3rd request under original policy is denied; trying to raise limit still fails closed
    clock = 14_000;
    expect((await limiter.check("k1", originalPolicy)).allowed).toBe(false);
    expect((await limiter.check("k1", { limit: 10, windowMs: 10_000 })).allowed).toBe(false);
  });

  it("fails closed on changed windowMs and never prunes timestamps using the caller-supplied policy", async () => {
    let clock = 10_000;
    const limiter = new DevMemoryRateLimiter({ maxEntries: 10, now: () => clock });
    const originalPolicy = { limit: 1, windowMs: 10_000 };

    // Record at t = 10_000; active until t = 20_000
    expect(await limiter.check("k1", originalPolicy)).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    // At t = 12_000, caller tries to shrink windowMs to 1_000 (which would falsely expire t = 10_000)
    clock = 12_000;
    const shrunkWindow = await limiter.check("k1", { limit: 1, windowMs: 1_000 });
    expect(shrunkWindow).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 8,
    });

    // Caller tries to expand windowMs to 60_000 -> must also fail closed
    clock = 13_000;
    const expandedWindow = await limiter.check("k1", { limit: 1, windowMs: 60_000 });
    expect(expandedWindow).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 7,
    });

    // Original timestamp was NOT pruned and original windowMs (10_000) was NOT changed
    clock = 19_999;
    expect(await limiter.check("k1", originalPolicy)).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 1,
    });

    // At exact half-open boundary t = 20_000, original bucket expires cleanly and a new policy can bind
    clock = 20_000;
    expect(await limiter.check("k1", { limit: 3, windowMs: 5_000 })).toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSeconds: 0,
    });
  });

  it("fails closed when maxEntries is saturated without silently evicting active keys", async () => {
    let clock = 1_000;
    const limiter = new DevMemoryRateLimiter({ maxEntries: 2, now: () => clock });
    const policy = { limit: 1, windowMs: 10_000 };

    expect((await limiter.check("key-a", policy)).allowed).toBe(true);
    expect((await limiter.check("key-b", policy)).allowed).toBe(true);

    // At capacity (2/2 active): unseen key-c must be denied, not evict key-a
    clock = 2_000;
    const saturated = await limiter.check("key-c", policy);
    expect(saturated.allowed).toBe(false);
    expect(saturated.remaining).toBe(0);
    expect(Number.isFinite(saturated.retryAfterSeconds)).toBe(true);
    expect(saturated.retryAfterSeconds).toBe(9);

    // Verify key-a was NOT evicted and is still denied within its window
    expect((await limiter.check("key-a", policy)).allowed).toBe(false);

    // Once entries expire (t = 11_000), sweep frees capacity for key-c
    clock = 11_000;
    expect((await limiter.check("key-c", policy)).allowed).toBe(true);
  });

  it("calculates capacity-saturation retryAfterSeconds from the actual earliest active bucket expiry", async () => {
    let clock = 1_000;
    const limiter = new DevMemoryRateLimiter({ maxEntries: 2, now: () => clock });

    // key-a gets hits at t = 1_000 and t = 8_000 (windowMs = 10_000):
    // oldest timestamp expires at 11_000, but bucket slot only frees at 18_000.
    expect((await limiter.check("key-a", { limit: 2, windowMs: 10_000 })).allowed).toBe(true);

    // key-b gets a single hit at t = 5_000 (windowMs = 10_000): bucket slot frees at 15_000.
    clock = 5_000;
    expect((await limiter.check("key-b", { limit: 1, windowMs: 10_000 })).allowed).toBe(true);

    clock = 8_000;
    expect((await limiter.check("key-a", { limit: 2, windowMs: 10_000 })).allowed).toBe(true);

    // At t = 9_000, earliest bucket expiry is key-b at 15_000 (6s), NOT key-a's oldest at 11_000 (2s).
    clock = 9_000;
    expect(await limiter.check("key-c", { limit: 1, windowMs: 10_000 })).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 6,
    });

    // At t = 11_000, key-a's first timestamp expired, but key-a still holds [8_000] so capacity is still full.
    clock = 11_000;
    expect(await limiter.check("key-c", { limit: 1, windowMs: 10_000 })).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 4,
    });

    // At t = 15_000, key-b expires and frees capacity for key-c.
    clock = 15_000;
    expect(await limiter.check("key-c", { limit: 1, windowMs: 10_000 })).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
  });

  it("picks the earliest bucket expiry across heterogeneous bucket windows under saturation", async () => {
    let clock = 1_000;
    const limiter = new DevMemoryRateLimiter({ maxEntries: 2, now: () => clock });

    // key-long expires at 31_000
    expect((await limiter.check("key-long", { limit: 1, windowMs: 30_000 })).allowed).toBe(true);

    // key-short expires at 7_000
    clock = 2_000;
    expect((await limiter.check("key-short", { limit: 1, windowMs: 5_000 })).allowed).toBe(true);

    // At t = 3_000, earliest expiry is key-short at 7_000 -> 4s
    clock = 3_000;
    expect(await limiter.check("key-new", { limit: 1, windowMs: 10_000 })).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 4,
    });
  });

  it("rejects DevMemoryRateLimiter in production while allowing external implementations", () => {
    const devLimiter = new DevMemoryRateLimiter();
    const distributedStub: RateLimiter = {
      async check() {
        return { allowed: true, remaining: 10, retryAfterSeconds: 0 };
      },
    };

    expect(() => assertProductionRateLimiterSafe(devLimiter, "development")).not.toThrow();
    expect(() => assertProductionRateLimiterSafe(devLimiter, "production")).toThrow(
      /not permitted in production/
    );
    expect(() => assertProductionRateLimiterSafe(distributedStub, "production")).not.toThrow();
  });
});
