import "server-only";
import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import { getServerSecrets, parseAllowPublicWrites } from "@/lib/env.server";
import { computeRateLimitKeyHash } from "@/lib/security/dedupe";
import { DevMemoryRateLimiter, type RateLimitPolicy } from "@/lib/security/rate-limit";
import { callCheckRateLimit } from "@/lib/supabase/rpc-writer";

export type FeatureMode = "demo" | "supabase";

/**
 * Supabase mode requires public env plus server secrets (service-role key for
 * the allow-listed RPC writer and the dedupe salt). Anything missing or
 * malformed degrades to clearly-labelled demo mode instead of failing open.
 */
export function getFeatureMode(): FeatureMode {
  try {
    if (!getPublicEnv().isSupabaseConfigured) {
      return "demo";
    }
    getServerSecrets();
    return "supabase";
  } catch {
    return "demo";
  }
}

export interface WriteGuardrailEnv {
  readonly NODE_ENV?: string;
  readonly VERCEL_ENV?: string;
  readonly ALLOW_PUBLIC_WRITES?: string;
}

/**
 * Public-write guardrail for pledge / check-in / mosque submission.
 *
 * Matrix (Supabase mode only; demo mode is never blocked):
 * - Local dev / test (no VERCEL_ENV, NODE_ENV != production): allowed.
 * - Vercel Preview or Development (VERCEL_ENV=preview|development): allowed,
 *   even though NODE_ENV is "production" there.
 * - Production (VERCEL_ENV=production, or NODE_ENV=production without
 *   Vercel): allowed ONLY when ALLOW_PUBLIC_WRITES is exactly "true" — a
 *   deliberate go-live switch. Unset, "false", or malformed values block.
 */
export function isPublicWriteBlocked(
  mode: FeatureMode,
  env: WriteGuardrailEnv = process.env
): boolean {
  if (mode !== "supabase") {
    return false;
  }
  const vercelEnv = env.VERCEL_ENV?.trim();
  if (vercelEnv === "preview" || vercelEnv === "development") {
    return false;
  }
  const isProduction = vercelEnv === "production" || env.NODE_ENV === "production";
  if (!isProduction) {
    return false;
  }
  try {
    return !parseAllowPublicWrites(env.ALLOW_PUBLIC_WRITES);
  } catch {
    // Malformed flag fails closed.
    return true;
  }
}

/** Backwards-compatible alias; semantics are now VERCEL_ENV-aware. */
export function isProductionWriteBlocked(mode: FeatureMode): boolean {
  return isPublicWriteBlocked(mode);
}

const globalLimiter = globalThis as typeof globalThis & {
  __rijalulRateLimiter?: DevMemoryRateLimiter;
};

function limiter(): DevMemoryRateLimiter {
  globalLimiter.__rijalulRateLimiter ??= new DevMemoryRateLimiter();
  return globalLimiter.__rijalulRateLimiter;
}

export const WRITE_RATE_POLICY: RateLimitPolicy = { limit: 10, windowMs: 60_000 };

/** First-layer in-memory rate limit by an opaque scope+token key. Raw tokens are never logged. */
export async function checkWriteRateLimit(scope: string, clientToken: string) {
  return limiter().check(`${scope}:${clientToken}`, WRITE_RATE_POLICY);
}

export type DistributedRateScope = "pledge" | "checkin" | "mosque_submission";

export interface DistributedRatePolicy {
  readonly limit: number;
  readonly windowSeconds: number;
}

/**
 * Distributed (PostgreSQL) fixed-window limits, applied in Supabase mode on
 * top of the in-memory first layer. Two counters per route: a strict
 * per-client counter (client token, or organizer contact for mosque
 * submissions) and a generous per-IP counter that blunts token rotation
 * while tolerating shared carrier-grade NAT addresses common in Bangladesh.
 */
export const DISTRIBUTED_RATE_POLICIES: Record<
  DistributedRateScope,
  { readonly client: DistributedRatePolicy; readonly ip: DistributedRatePolicy }
> = {
  pledge: {
    client: { limit: 5, windowSeconds: 60 },
    ip: { limit: 60, windowSeconds: 60 },
  },
  checkin: {
    client: { limit: 10, windowSeconds: 60 },
    ip: { limit: 120, windowSeconds: 60 },
  },
  mosque_submission: {
    client: { limit: 3, windowSeconds: 3600 },
    ip: { limit: 10, windowSeconds: 3600 },
  },
};

export interface DistributedRateDecision {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
  /** True when the rate-limit RPC errored; callers must fail closed (503). */
  readonly unavailable: boolean;
}

const IP_SHAPE_REGEX = /^[0-9a-fA-F:.]{3,45}$/;

/**
 * Extracts the client IP from proxy headers (Vercel sets x-forwarded-for).
 * Returns null when absent or malformed. The raw value is used only as
 * HMAC input and must never be logged or stored.
 */
export function extractClientIp(request: Request): string | null {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const firstForwarded = forwardedFor?.split(",")[0]?.trim();
  const candidate = firstForwarded || request.headers.get("x-real-ip")?.trim() || null;
  if (!candidate || !IP_SHAPE_REGEX.test(candidate)) {
    return null;
  }
  return candidate;
}

async function checkOneCounter(
  rpcScope: string,
  keyMaterial: string,
  policy: DistributedRatePolicy
): Promise<DistributedRateDecision> {
  try {
    const keyHash = computeRateLimitKeyHash({ scope: rpcScope, keyMaterial });
    const { data, error } = await callCheckRateLimit({
      p_scope: rpcScope,
      p_key_hash: keyHash,
      p_limit: policy.limit,
      p_window_seconds: policy.windowSeconds,
    });
    if (error || !data) {
      return { allowed: false, retryAfterSeconds: 0, unavailable: true };
    }
    return {
      allowed: data.allowed,
      retryAfterSeconds: data.allowed ? 0 : Math.max(1, data.retry_after_seconds),
      unavailable: false,
    };
  } catch {
    return { allowed: false, retryAfterSeconds: 0, unavailable: true };
  }
}

/**
 * Distributed rate-limit check for a public write in Supabase mode.
 * Fails closed: any RPC error returns `unavailable: true` so the route can
 * refuse the write with a Bangla 503 instead of writing unprotected.
 */
export async function checkDistributedWriteRateLimit(
  scope: DistributedRateScope,
  clientKeyMaterial: string,
  request: Request
): Promise<DistributedRateDecision> {
  const policies = DISTRIBUTED_RATE_POLICIES[scope];

  const clientDecision = await checkOneCounter(scope, clientKeyMaterial, policies.client);
  if (!clientDecision.allowed) {
    return clientDecision;
  }

  const clientIp = extractClientIp(request);
  if (clientIp === null) {
    // No trustworthy IP header (e.g. local dev): the strict per-client
    // counter above still applies.
    return clientDecision;
  }
  return checkOneCounter(`${scope}_ip`, clientIp, policies.ip);
}

export function jsonError(status: number, messageBn: string, retryAfterSeconds?: number) {
  return NextResponse.json(
    { ok: false, messageBn },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(retryAfterSeconds ? { "Retry-After": String(retryAfterSeconds) } : {}),
      },
    }
  );
}

export function jsonOk(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(
    { ok: true, ...body },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export const MESSAGES = {
  invalid: "প্রদত্ত তথ্য সঠিক নয়। অনুগ্রহ করে যাচাই করে আবার চেষ্টা করুন।",
  rateLimited: "অনেক বেশি অনুরোধ এসেছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।",
  rateLimitUnavailable:
    "নিরাপত্তা যাচাই এই মুহূর্তে সম্পন্ন করা যাচ্ছে না। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।",
  duplicate: "আজকের জন্য এই তথ্য ইতিমধ্যেই জমা হয়েছে।",
  productionBlocked: "এই সুবিধাটি এখনো সবার জন্য চালু হয়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।",
  internal: "দুঃখিত, এই মুহূর্তে অনুরোধটি সম্পন্ন করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।",
} as const;
