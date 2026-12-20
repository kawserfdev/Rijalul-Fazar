// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockCallCheckRateLimit = vi.fn();
const mockCallSubmitMosqueSubmission = vi.fn();

vi.mock("@/lib/supabase/rpc-writer", () => ({
  callCheckRateLimit: (...args: unknown[]) => mockCallCheckRateLimit(...args),
  callSubmitMosqueSubmission: (...args: unknown[]) => mockCallSubmitMosqueSubmission(...args),
  callSubmitPublicPledge: vi.fn(),
  callSubmitSelfReportedCheckin: vi.fn(),
}));

import {
  checkDistributedWriteRateLimit,
  extractClientIp,
  isPublicWriteBlocked,
} from "@/lib/feature-api.server";
import { POST as mosquePost } from "@/app/api/mosques/route";

const ORIGINAL_ENV = { ...process.env };
const VALID_SALT = "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8";

function clearEnv(): void {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.CHECKIN_DEDUPE_SALT;
  delete process.env.VERCEL_ENV;
  delete process.env.ALLOW_PUBLIC_WRITES;
}

function setSupabaseEnv(): void {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key-placeholder-value-12345";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "server-role-key-placeholder-value-67890";
  process.env.CHECKIN_DEDUPE_SALT = VALID_SALT;
}

describe("public-write guardrail matrix", () => {
  it("never blocks demo mode", () => {
    expect(isPublicWriteBlocked("demo", { NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(
      false
    );
  });

  it("allows local dev and test in Supabase mode", () => {
    expect(isPublicWriteBlocked("supabase", { NODE_ENV: "development" })).toBe(false);
    expect(isPublicWriteBlocked("supabase", { NODE_ENV: "test" })).toBe(false);
    expect(isPublicWriteBlocked("supabase", {})).toBe(false);
  });

  it("allows Vercel Preview/Development despite NODE_ENV=production", () => {
    expect(
      isPublicWriteBlocked("supabase", { NODE_ENV: "production", VERCEL_ENV: "preview" })
    ).toBe(false);
    expect(
      isPublicWriteBlocked("supabase", { NODE_ENV: "production", VERCEL_ENV: "development" })
    ).toBe(false);
  });

  it("blocks production unless ALLOW_PUBLIC_WRITES is exactly true", () => {
    const prod = { NODE_ENV: "production", VERCEL_ENV: "production" };
    expect(isPublicWriteBlocked("supabase", prod)).toBe(true);
    expect(isPublicWriteBlocked("supabase", { ...prod, ALLOW_PUBLIC_WRITES: "false" })).toBe(true);
    expect(isPublicWriteBlocked("supabase", { ...prod, ALLOW_PUBLIC_WRITES: "TRUE" })).toBe(true);
    expect(isPublicWriteBlocked("supabase", { ...prod, ALLOW_PUBLIC_WRITES: "yes" })).toBe(true);
    expect(isPublicWriteBlocked("supabase", { ...prod, ALLOW_PUBLIC_WRITES: "true" })).toBe(false);
  });

  it("blocks self-hosted production (NODE_ENV=production, no VERCEL_ENV) without the flag", () => {
    expect(isPublicWriteBlocked("supabase", { NODE_ENV: "production" })).toBe(true);
    expect(
      isPublicWriteBlocked("supabase", { NODE_ENV: "production", ALLOW_PUBLIC_WRITES: "true" })
    ).toBe(false);
  });
});

describe("distributed rate-limit decision handling", () => {
  beforeEach(() => {
    clearEnv();
    setSupabaseEnv();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  function requestWithIp(ip?: string): Request {
    return new Request("http://localhost/api/pledge", {
      method: "POST",
      headers: ip ? { "x-forwarded-for": ip } : {},
    });
  }

  it("extracts the first forwarded IP and rejects malformed values", () => {
    expect(extractClientIp(requestWithIp("203.0.113.7, 10.0.0.1"))).toBe("203.0.113.7");
    expect(extractClientIp(requestWithIp("not-an-ip!!"))).toBeNull();
    expect(extractClientIp(requestWithIp())).toBeNull();
  });

  it("allows when client and IP counters allow, sending only hashed keys", async () => {
    mockCallCheckRateLimit.mockResolvedValue({
      data: { allowed: true, remaining: 4, retry_after_seconds: 0 },
      error: null,
    });

    const decision = await checkDistributedWriteRateLimit(
      "pledge",
      "client-token-1234567890",
      requestWithIp("203.0.113.7")
    );

    expect(decision).toEqual({ allowed: true, retryAfterSeconds: 0, unavailable: false });
    expect(mockCallCheckRateLimit).toHaveBeenCalledTimes(2);
    const [clientArgs] = mockCallCheckRateLimit.mock.calls[0] as [
      { p_scope: string; p_key_hash: string; p_limit: number; p_window_seconds: number },
    ];
    expect(clientArgs.p_scope).toBe("pledge");
    expect(clientArgs.p_key_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(clientArgs.p_key_hash).not.toContain("client-token");
    expect(clientArgs.p_limit).toBe(5);
    expect(clientArgs.p_window_seconds).toBe(60);
    const [ipArgs] = mockCallCheckRateLimit.mock.calls[1] as [{ p_scope: string }];
    expect(ipArgs.p_scope).toBe("pledge_ip");
  });

  it("returns 429 decision with retry-after when the client counter is exhausted", async () => {
    mockCallCheckRateLimit.mockResolvedValue({
      data: { allowed: false, remaining: 0, retry_after_seconds: 42 },
      error: null,
    });

    const decision = await checkDistributedWriteRateLimit(
      "mosque_submission",
      "organizer@example.com",
      requestWithIp("203.0.113.7")
    );

    expect(decision).toEqual({ allowed: false, retryAfterSeconds: 42, unavailable: false });
    expect(mockCallCheckRateLimit).toHaveBeenCalledTimes(1);
  });

  it("fails closed (unavailable) when the RPC errors or returns no data", async () => {
    mockCallCheckRateLimit.mockResolvedValue({
      data: null,
      error: { code: "PGRST202", message: "function not found" },
    });
    expect(
      await checkDistributedWriteRateLimit("checkin", "client-token-1234567890", requestWithIp())
    ).toEqual({ allowed: false, retryAfterSeconds: 0, unavailable: true });

    mockCallCheckRateLimit.mockRejectedValue(new Error("network down"));
    expect(
      await checkDistributedWriteRateLimit("checkin", "client-token-1234567890", requestWithIp())
    ).toEqual({ allowed: false, retryAfterSeconds: 0, unavailable: true });
  });

  it("skips the IP counter when no IP header is present", async () => {
    mockCallCheckRateLimit.mockResolvedValue({
      data: { allowed: true, remaining: 9, retry_after_seconds: 0 },
      error: null,
    });

    const decision = await checkDistributedWriteRateLimit(
      "checkin",
      "client-token-1234567890",
      requestWithIp()
    );

    expect(decision.allowed).toBe(true);
    expect(mockCallCheckRateLimit).toHaveBeenCalledTimes(1);
  });
});

describe("mosque submission route", () => {
  beforeEach(() => {
    clearEnv();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  const validBody = {
    nameBn: "বায়তুল মোকাররম মসজিদ",
    districtCode: "dhaka",
    upazilaCode: "motijheel",
    areaLabelBn: "মতিঝিল",
    organizerContact: "organizer@example.com",
  };

  function mosqueRequest(body: unknown): Request {
    return new Request("http://localhost/api/mosques", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9" },
      body: JSON.stringify(body),
    });
  }

  it("uses labelled demo queue when Supabase env is absent", async () => {
    const response = await mosquePost(mosqueRequest(validBody));
    expect(response.status).toBe(201);
    const json = (await response.json()) as Record<string, unknown>;
    expect(json.mode).toBe("demo");
    expect(json.status).toBe("pending_moderation");
    expect(JSON.stringify(json)).not.toContain("organizer@example.com");
    expect(mockCallSubmitMosqueSubmission).not.toHaveBeenCalled();
  });

  it("persists via RPC in Preview and never returns the organizer contact", async () => {
    setSupabaseEnv();
    process.env.VERCEL_ENV = "preview";
    mockCallCheckRateLimit.mockResolvedValue({
      data: { allowed: true, remaining: 2, retry_after_seconds: 0 },
      error: null,
    });
    mockCallSubmitMosqueSubmission.mockResolvedValue({
      data: { submission_status: "pending_moderation", already_submitted: false },
      error: null,
    });

    const response = await mosquePost(mosqueRequest(validBody));
    expect(response.status).toBe(201);
    const json = (await response.json()) as Record<string, unknown>;
    expect(json.mode).toBe("supabase");
    expect(json.alreadySubmitted).toBe(false);
    expect(JSON.stringify(json)).not.toContain("organizer@example.com");
    expect(mockCallSubmitMosqueSubmission).toHaveBeenCalledWith({
      p_name_bn: validBody.nameBn,
      p_district_code: "dhaka",
      p_upazila_code: "motijheel",
      p_area_label_bn: "মতিঝিল",
      p_organizer_contact: "organizer@example.com",
    });
  });

  it("reports duplicate pending submissions honestly with 200", async () => {
    setSupabaseEnv();
    process.env.VERCEL_ENV = "preview";
    mockCallCheckRateLimit.mockResolvedValue({
      data: { allowed: true, remaining: 2, retry_after_seconds: 0 },
      error: null,
    });
    mockCallSubmitMosqueSubmission.mockResolvedValue({
      data: { submission_status: "pending_moderation", already_submitted: true },
      error: null,
    });

    const response = await mosquePost(
      mosqueRequest({ ...validBody, organizerContact: "other@example.com" })
    );
    expect(response.status).toBe(200);
    const json = (await response.json()) as Record<string, unknown>;
    expect(json.alreadySubmitted).toBe(true);
  });

  it("blocks production writes without the go-live flag", async () => {
    setSupabaseEnv();
    process.env.VERCEL_ENV = "production";
    delete process.env.ALLOW_PUBLIC_WRITES;

    const response = await mosquePost(
      mosqueRequest({ ...validBody, organizerContact: "prod@example.com" })
    );
    expect(response.status).toBe(503);
    expect(mockCallSubmitMosqueSubmission).not.toHaveBeenCalled();
  });

  it("fails closed with 503 when the rate-limit RPC is unavailable", async () => {
    setSupabaseEnv();
    process.env.VERCEL_ENV = "preview";
    mockCallCheckRateLimit.mockResolvedValue({
      data: null,
      error: { code: "PGRST202", message: "function not found" },
    });

    const response = await mosquePost(
      mosqueRequest({ ...validBody, organizerContact: "closed@example.com" })
    );
    expect(response.status).toBe(503);
    expect(mockCallSubmitMosqueSubmission).not.toHaveBeenCalled();
  });
});
