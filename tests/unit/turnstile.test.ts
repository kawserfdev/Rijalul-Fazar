// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  getTurnstileConfig,
  getTurnstileSiteKey,
  isTurnstileEnabled,
  verifyTurnstileToken,
} from "@/lib/security/turnstile.server";
import { publicPledgeInputSchema, selfReportedCheckinInputSchema } from "@/lib/validation/schemas";
import { mosqueSubmissionSchema } from "@/lib/validation/mosque";

const ENABLED_ENV = {
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "test-site-key",
  TURNSTILE_SECRET_KEY: "test-secret-key",
};

function fetchReturning(body: unknown, ok = true): typeof fetch {
  return vi.fn(async () => ({
    ok,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe("turnstile config (env-gated rollout)", () => {
  it("is disabled when neither key is set", () => {
    expect(getTurnstileConfig({})).toBeNull();
    expect(isTurnstileEnabled({})).toBe(false);
    expect(getTurnstileSiteKey({})).toBeNull();
  });

  it("is disabled when only one key is set", () => {
    expect(getTurnstileConfig({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "test-site-key" })).toBeNull();
    expect(getTurnstileConfig({ TURNSTILE_SECRET_KEY: "test-secret-key" })).toBeNull();
    // Widget must not render without server enforcement behind it.
    expect(getTurnstileSiteKey({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "test-site-key" })).toBeNull();
  });

  it("is disabled for blank or whitespace-containing keys", () => {
    expect(
      getTurnstileConfig({
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: "  ",
        TURNSTILE_SECRET_KEY: "test-secret-key",
      })
    ).toBeNull();
    expect(
      getTurnstileConfig({
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: "test-site-key",
        TURNSTILE_SECRET_KEY: "has space",
      })
    ).toBeNull();
  });

  it("is enabled when both keys are set", () => {
    expect(getTurnstileConfig(ENABLED_ENV)).toEqual({
      siteKey: "test-site-key",
      secretKey: "test-secret-key",
    });
    expect(isTurnstileEnabled(ENABLED_ENV)).toBe(true);
    expect(getTurnstileSiteKey(ENABLED_ENV)).toBe("test-site-key");
  });
});

describe("verifyTurnstileToken", () => {
  it("skips verification when disabled, without calling Cloudflare", async () => {
    const fetchImpl = fetchReturning({ success: true });
    await expect(verifyTurnstileToken(null, { env: {}, fetchImpl })).resolves.toEqual({
      ok: true,
      skipped: true,
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("accepts a token Cloudflare verifies", async () => {
    const fetchImpl = fetchReturning({ success: true });
    await expect(
      verifyTurnstileToken("valid-token", {
        env: ENABLED_ENV,
        fetchImpl,
        remoteIp: "203.0.113.10",
      })
    ).resolves.toEqual({ ok: true, skipped: false });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchImpl as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    const body = init.body as URLSearchParams;
    expect(body.get("secret")).toBe("test-secret-key");
    expect(body.get("response")).toBe("valid-token");
    expect(body.get("remoteip")).toBe("203.0.113.10");
  });

  it("rejects a token Cloudflare refuses", async () => {
    const fetchImpl = fetchReturning({ success: false, "error-codes": ["invalid-input-response"] });
    await expect(
      verifyTurnstileToken("bad-token", { env: ENABLED_ENV, fetchImpl })
    ).resolves.toEqual({ ok: false, skipped: false });
  });

  it("fails closed on a missing token without calling Cloudflare", async () => {
    const fetchImpl = fetchReturning({ success: true });
    for (const token of [null, undefined, "", "   "]) {
      await expect(verifyTurnstileToken(token, { env: ENABLED_ENV, fetchImpl })).resolves.toEqual({
        ok: false,
        skipped: false,
      });
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("fails closed on network errors and non-OK responses", async () => {
    const throwingFetch = vi.fn(async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    await expect(
      verifyTurnstileToken("valid-token", { env: ENABLED_ENV, fetchImpl: throwingFetch })
    ).resolves.toEqual({ ok: false, skipped: false });

    await expect(
      verifyTurnstileToken("valid-token", {
        env: ENABLED_ENV,
        fetchImpl: fetchReturning({ success: true }, false),
      })
    ).resolves.toEqual({ ok: false, skipped: false });
  });
});

describe("turnstileToken in submission schemas", () => {
  const clientToken = "a".repeat(32);

  it("pledge schema accepts an optional token and defaults it to null", () => {
    const base = {
      participantGroup: "youth",
      guardianConfirmed: false,
      districtCode: "dhaka",
      clientToken,
    };
    expect(publicPledgeInputSchema.parse(base).turnstileToken).toBeNull();
    expect(
      publicPledgeInputSchema.parse({ ...base, turnstileToken: "token-123" }).turnstileToken
    ).toBe("token-123");
  });

  it("check-in and mosque schemas accept an optional token", () => {
    expect(
      selfReportedCheckinInputSchema.parse({
        districtCode: "dhaka",
        upazilaCode: "mirpur",
        clientToken,
        turnstileToken: "token-123",
      }).turnstileToken
    ).toBe("token-123");
    expect(
      mosqueSubmissionSchema.parse({
        nameBn: "পরীক্ষামূলক মসজিদ",
        districtCode: "dhaka",
        upazilaCode: "mirpur",
        organizerContact: "test@example.com",
      }).turnstileToken
    ).toBeNull();
  });
});
