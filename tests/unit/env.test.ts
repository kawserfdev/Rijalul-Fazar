// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getPublicEnv, getRequiredPublicSupabaseEnv } from "@/lib/env";
import {
  getAllowPublicWrites,
  getCheckinDedupeSalt,
  getServerSecrets,
  getSupabaseServiceRoleKey,
  parseAllowPublicWrites,
} from "@/lib/env.server";

const ORIGINAL_ENV = { ...process.env };
const VALID_ANON_KEY = "public-anon-key-placeholder-value-12345";
const VALID_SERVICE_ROLE_KEY = "server-role-key-placeholder-value-67890";
const VALID_DEDUPE_SALT = "a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8";
const HTTPS_SUPABASE_URL = "https://example.supabase.co";
const LOCALHOST_URL = ["http:", "", "localhost:54321"].join("/");
const LOOPBACK_URL = ["http:", "", "127.0.0.1:54321"].join("/");
const INSECURE_REMOTE_URL = ["http:", "", "example.supabase.co"].join("/");
const FTP_URL = ["ftp:", "", "example.com"].join("/");

function clearSupabaseEnv(): void {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.CHECKIN_DEDUPE_SALT;
}

describe("public environment validation (src/lib/env.ts)", () => {
  beforeEach(() => {
    clearSupabaseEnv();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("returns safe unconfigured state when optional Supabase variables are absent", () => {
    expect(getPublicEnv()).toEqual({
      supabaseUrl: null,
      supabaseAnonKey: null,
      isSupabaseConfigured: false,
    });
  });

  it("treats blank whitespace Supabase variables as unset", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "   ";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "  ";

    expect(getPublicEnv()).toEqual({
      supabaseUrl: null,
      supabaseAnonKey: null,
      isSupabaseConfigured: false,
    });
  });

  it("accepts valid https and local development Supabase URLs", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = HTTPS_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_ANON_KEY;

    expect(getPublicEnv()).toEqual({
      supabaseUrl: HTTPS_SUPABASE_URL,
      supabaseAnonKey: VALID_ANON_KEY,
      isSupabaseConfigured: true,
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = LOOPBACK_URL;
    expect(getRequiredPublicSupabaseEnv()).toEqual({
      supabaseUrl: LOOPBACK_URL,
      supabaseAnonKey: VALID_ANON_KEY,
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = LOCALHOST_URL;
    expect(getRequiredPublicSupabaseEnv().supabaseUrl).toBe(LOCALHOST_URL);
  });

  it("rejects malformed or non-https remote Supabase URLs", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-valid-url";
    expect(() => getPublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);

    process.env.NEXT_PUBLIC_SUPABASE_URL = INSECURE_REMOTE_URL;
    expect(() => getPublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);

    process.env.NEXT_PUBLIC_SUPABASE_URL = FTP_URL;
    expect(() => getPublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("rejects whitespace inside NEXT_PUBLIC_SUPABASE_ANON_KEY", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = HTTPS_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "bad key with spaces";

    expect(() => getPublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  });

  it("throws when getRequiredPublicSupabaseEnv is called without both public variables", () => {
    expect(() => getRequiredPublicSupabaseEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);

    process.env.NEXT_PUBLIC_SUPABASE_URL = HTTPS_SUPABASE_URL;
    expect(() => getRequiredPublicSupabaseEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  });
});

describe("server environment validation (src/lib/env.server.ts)", () => {
  beforeEach(() => {
    clearSupabaseEnv();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("throws when privileged server secrets are missing or blank", () => {
    expect(() => getSupabaseServiceRoleKey()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(() => getCheckinDedupeSalt()).toThrow(/CHECKIN_DEDUPE_SALT/);

    process.env.SUPABASE_SERVICE_ROLE_KEY = "   ";
    process.env.CHECKIN_DEDUPE_SALT = "   ";
    expect(() => getSupabaseServiceRoleKey()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(() => getCheckinDedupeSalt()).toThrow(/CHECKIN_DEDUPE_SALT/);
  });

  it("returns validated server secrets when properly configured", () => {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_ANON_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = VALID_SERVICE_ROLE_KEY;
    process.env.CHECKIN_DEDUPE_SALT = VALID_DEDUPE_SALT;

    expect(getServerSecrets()).toEqual({
      supabaseServiceRoleKey: VALID_SERVICE_ROLE_KEY,
      checkinDedupeSalt: VALID_DEDUPE_SALT,
    });
  });

  it("rejects short, whitespace-containing, or anon-matching service-role keys", () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "too-short";
    expect(() => getSupabaseServiceRoleKey()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);

    process.env.SUPABASE_SERVICE_ROLE_KEY = "contains whitespace inside key value";
    expect(() => getSupabaseServiceRoleKey()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);

    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = VALID_ANON_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = VALID_ANON_KEY;
    expect(() => getSupabaseServiceRoleKey()).toThrow(/must not match/);
  });

  it("rejects short or whitespace-containing CHECKIN_DEDUPE_SALT values", () => {
    process.env.CHECKIN_DEDUPE_SALT = "short-salt-under-32-chars";
    expect(() => getCheckinDedupeSalt()).toThrow(/CHECKIN_DEDUPE_SALT/);

    process.env.CHECKIN_DEDUPE_SALT = "salt with spaces that is well over thirty two chars";
    expect(() => getCheckinDedupeSalt()).toThrow(/CHECKIN_DEDUPE_SALT/);
  });

  it("never leaks malformed secret values in error messages", () => {
    const sentinelKey = "SENTINEL_BAD_KEY_99";
    const sentinelSalt = "SENTINEL_BAD_SALT_88";

    process.env.SUPABASE_SERVICE_ROLE_KEY = sentinelKey;
    let keyError = "";
    try {
      getSupabaseServiceRoleKey();
    } catch (error) {
      keyError = error instanceof Error ? error.message : String(error);
    }
    expect(keyError).toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(keyError).not.toContain(sentinelKey);

    process.env.CHECKIN_DEDUPE_SALT = sentinelSalt;
    let saltError = "";
    try {
      getCheckinDedupeSalt();
    } catch (error) {
      saltError = error instanceof Error ? error.message : String(error);
    }
    expect(saltError).toContain("CHECKIN_DEDUPE_SALT");
    expect(saltError).not.toContain(sentinelSalt);
  });
});

describe("ALLOW_PUBLIC_WRITES go-live switch (src/lib/env.server.ts)", () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("defaults to false when unset or blank", () => {
    expect(parseAllowPublicWrites(undefined)).toBe(false);
    expect(parseAllowPublicWrites("")).toBe(false);
    expect(parseAllowPublicWrites("   ")).toBe(false);
    delete process.env.ALLOW_PUBLIC_WRITES;
    expect(getAllowPublicWrites()).toBe(false);
  });

  it("accepts only exact true/false strings", () => {
    expect(parseAllowPublicWrites("true")).toBe(true);
    expect(parseAllowPublicWrites(" true ")).toBe(true);
    expect(parseAllowPublicWrites("false")).toBe(false);
    process.env.ALLOW_PUBLIC_WRITES = "true";
    expect(getAllowPublicWrites()).toBe(true);
  });

  it("rejects malformed values so typos cannot enable production writes", () => {
    for (const bad of ["TRUE", "1", "yes", "on", "enabled", "truee"]) {
      expect(() => parseAllowPublicWrites(bad)).toThrow(/ALLOW_PUBLIC_WRITES/);
    }
  });
});
