export interface RateLimitPolicy {
  readonly limit: number;
  readonly windowMs: number;
}

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

export interface RateLimiter {
  check(key: string, policy: RateLimitPolicy): Promise<RateLimitDecision>;
}

export interface DevMemoryRateLimiterOptions {
  readonly maxEntries?: number;
  readonly now?: () => number;
}

interface KeyBucket {
  timestamps: number[];
  readonly limit: number;
  readonly windowMs: number;
}

const DEFAULT_MAX_ENTRIES = 1000;

function isValidPolicy(policy: RateLimitPolicy): boolean {
  return (
    policy !== null &&
    typeof policy === "object" &&
    Number.isSafeInteger(policy.limit) &&
    policy.limit >= 1 &&
    Number.isFinite(policy.windowMs) &&
    policy.windowMs > 0
  );
}

function toRetryAfterSeconds(remainingMs: number): number {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(remainingMs / 1000));
}

function minTimestamp(timestamps: readonly number[]): number {
  let min = Number.POSITIVE_INFINITY;
  for (const timestamp of timestamps) {
    if (timestamp < min) {
      min = timestamp;
    }
  }
  return min;
}

function maxTimestamp(timestamps: readonly number[]): number {
  let max = Number.NEGATIVE_INFINITY;
  for (const timestamp of timestamps) {
    if (timestamp > max) {
      max = timestamp;
    }
  }
  return max;
}

/**
 * NON-PRODUCTION development-only in-memory sliding-window rate limiter.
 *
 * WARNING: Unsuitable as the only limiter for multi-instance or serverless
 * production environments (e.g., Vercel) because memory resets on cold
 * starts and is not shared across isolates. It is the first layer only; in
 * Supabase mode routes also call the distributed PostgreSQL fixed-window
 * limiter (`check_rate_limit` RPC, migration 20261220000100 — written but
 * not yet applied to the live project) and fail closed if it errors.
 * Production public writes additionally require the deliberate
 * ALLOW_PUBLIC_WRITES=true go-live switch (see feature-api.server.ts), and
 * bot protection (e.g. Turnstile) is still recommended before go-live.
 *
 * Expiry boundary semantics:
 * A request recorded at timestamp `t` is expired when `now - t >= windowMs`
 * (half-open interval `[t, t + windowMs)`).
 *
 * Policy consistency semantics:
 * Each active key bucket binds its original `(limit, windowMs)` policy. Subsequent
 * requests for that active key with a different `limit` or `windowMs` fail closed
 * without modifying the bucket policy or pruning timestamps with the changed policy.
 *
 * Never log raw rate-limit keys or tokens.
 */
export class DevMemoryRateLimiter implements RateLimiter {
  private readonly maxEntries: number;
  private readonly now: () => number;
  private readonly buckets = new Map<string, KeyBucket>();

  constructor(options: DevMemoryRateLimiterOptions = {}) {
    const maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    if (!Number.isSafeInteger(maxEntries) || maxEntries < 1) {
      throw new Error("Invalid rate limiter configuration: maxEntries must be a positive integer.");
    }

    this.maxEntries = maxEntries;
    this.now = options.now ?? (() => Date.now());
  }

  private pruneBucket(bucket: KeyBucket, currentTime: number): number[] {
    return bucket.timestamps.filter((timestamp) => currentTime - timestamp < bucket.windowMs);
  }

  private pruneAllExpired(currentTime: number): void {
    for (const [entryKey, bucket] of this.buckets.entries()) {
      const active = this.pruneBucket(bucket, currentTime);
      if (active.length === 0) {
        this.buckets.delete(entryKey);
      } else {
        bucket.timestamps = active;
      }
    }
  }

  private computeEarliestExpiryMs(currentTime: number): number {
    let earliestRemainingMs = Number.POSITIVE_INFINITY;

    for (const bucket of this.buckets.values()) {
      if (bucket.timestamps.length === 0) {
        continue;
      }
      // A bucket frees a capacity slot only when its latest active timestamp expires.
      const latestActive = maxTimestamp(bucket.timestamps);
      const remainingMs = latestActive + bucket.windowMs - currentTime;
      if (remainingMs < earliestRemainingMs) {
        earliestRemainingMs = remainingMs;
      }
    }

    return earliestRemainingMs;
  }

  async check(key: string, policy: RateLimitPolicy): Promise<RateLimitDecision> {
    if (typeof key !== "string" || key.length === 0 || !isValidPolicy(policy)) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: 1,
      };
    }

    const currentTime = this.now();
    if (!Number.isFinite(currentTime)) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: 1,
      };
    }

    const existing = this.buckets.get(key);

    if (existing) {
      // Always prune using the bucket's stored windowMs, never a caller-supplied changed policy.
      const activeTimestamps = this.pruneBucket(existing, currentTime);
      if (activeTimestamps.length === 0) {
        this.buckets.delete(key);
      } else {
        existing.timestamps = activeTimestamps;

        if (existing.limit !== policy.limit || existing.windowMs !== policy.windowMs) {
          const latestActive = maxTimestamp(activeTimestamps);
          return {
            allowed: false,
            remaining: 0,
            retryAfterSeconds: toRetryAfterSeconds(latestActive + existing.windowMs - currentTime),
          };
        }

        if (activeTimestamps.length >= existing.limit) {
          const oldestActive = minTimestamp(activeTimestamps);
          return {
            allowed: false,
            remaining: 0,
            retryAfterSeconds: toRetryAfterSeconds(oldestActive + existing.windowMs - currentTime),
          };
        }

        activeTimestamps.push(currentTime);
        return {
          allowed: true,
          remaining: Math.max(0, existing.limit - activeTimestamps.length),
          retryAfterSeconds: 0,
        };
      }
    }

    if (this.buckets.size >= this.maxEntries) {
      this.pruneAllExpired(currentTime);
    }

    if (this.buckets.size >= this.maxEntries) {
      // Fail closed under capacity saturation rather than silently evicting active keys.
      const earliestRemainingMs = this.computeEarliestExpiryMs(currentTime);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: toRetryAfterSeconds(earliestRemainingMs),
      };
    }

    this.buckets.set(key, {
      timestamps: [currentTime],
      limit: policy.limit,
      windowMs: policy.windowMs,
    });

    return {
      allowed: true,
      remaining: Math.max(0, policy.limit - 1),
      retryAfterSeconds: 0,
    };
  }
}

/**
 * Guardrail preventing accidental use of DevMemoryRateLimiter as the only
 * production limiter. Routes must pair it with the distributed limiter;
 * this helper remains for callers that would otherwise rely on it alone.
 */
export function assertProductionRateLimiterSafe(
  limiter: RateLimiter,
  nodeEnv: string | undefined = process.env.NODE_ENV
): void {
  if (nodeEnv === "production" && limiter instanceof DevMemoryRateLimiter) {
    throw new Error(
      "DevMemoryRateLimiter is not permitted in production. Configure distributed rate limiting and bot protection before enabling public write endpoints."
    );
  }
}
