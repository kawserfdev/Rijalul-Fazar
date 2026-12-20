import "server-only";
import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import { getServerSecrets } from "@/lib/env.server";
import { DevMemoryRateLimiter, type RateLimitPolicy } from "@/lib/security/rate-limit";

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

/**
 * Repo guardrail (see src/lib/security/rate-limit.ts): public write endpoints
 * must not launch in production on the in-memory limiter. Until distributed
 * rate limiting + bot protection exist, Supabase-mode writes are refused in
 * production with a safe 503.
 */
export function isProductionWriteBlocked(mode: FeatureMode): boolean {
  return mode === "supabase" && process.env.NODE_ENV === "production";
}

const globalLimiter = globalThis as typeof globalThis & {
  __rijalulRateLimiter?: DevMemoryRateLimiter;
};

function limiter(): DevMemoryRateLimiter {
  globalLimiter.__rijalulRateLimiter ??= new DevMemoryRateLimiter();
  return globalLimiter.__rijalulRateLimiter;
}

export const WRITE_RATE_POLICY: RateLimitPolicy = { limit: 10, windowMs: 60_000 };

/** Rate-limit by an opaque scope+token key. Raw tokens are never logged. */
export async function checkWriteRateLimit(scope: string, clientToken: string) {
  return limiter().check(`${scope}:${clientToken}`, WRITE_RATE_POLICY);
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
  duplicate: "আজকের জন্য এই তথ্য ইতিমধ্যেই জমা হয়েছে।",
  productionBlocked:
    "নিরাপত্তা ব্যবস্থা (distributed rate limiting) চালু না হওয়া পর্যন্ত production-এ এই সুবিধা বন্ধ আছে।",
  internal: "দুঃখিত, এই মুহূর্তে অনুরোধটি সম্পন্ন করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।",
} as const;
