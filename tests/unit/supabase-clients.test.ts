// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockCreateBrowserClient = vi.fn();
const mockCreateServerClient = vi.fn();
const mockCreateClient = vi.fn();
const mockCookies = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createBrowserClient: (...args: unknown[]) => mockCreateBrowserClient(...args),
  createServerClient: (...args: unknown[]) => mockCreateServerClient(...args),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

vi.mock("next/headers", () => ({
  cookies: () => mockCookies(),
}));

import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import * as rpcWriter from "@/lib/supabase/rpc-writer";

const ORIGINAL_ENV = { ...process.env };
const TEST_SUPABASE_URL = "https://example.supabase.co";
const TEST_ANON_KEY = "public-anon-key-placeholder-value-12345";
const TEST_SERVICE_ROLE_KEY = "server-role-key-placeholder-value-67890";

function clearSupabaseEnv(): void {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.CHECKIN_DEDUPE_SALT;
}

describe("Supabase client architecture and security boundaries", () => {
  beforeEach(() => {
    clearSupabaseEnv();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  describe("browser client (src/lib/supabase/browser.ts)", () => {
    it("creates a browser client with public anon credentials only", () => {
      process.env.NEXT_PUBLIC_SUPABASE_URL = TEST_SUPABASE_URL;
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = TEST_ANON_KEY;
      process.env.SUPABASE_SERVICE_ROLE_KEY = TEST_SERVICE_ROLE_KEY;

      const fakeClient = { kind: "browser-client" };
      mockCreateBrowserClient.mockReturnValue(fakeClient);

      const client = createSupabaseBrowserClient();

      expect(client).toBe(fakeClient);
      expect(mockCreateBrowserClient).toHaveBeenCalledTimes(1);
      expect(mockCreateBrowserClient).toHaveBeenCalledWith(TEST_SUPABASE_URL, TEST_ANON_KEY);
    });

    it("never imports env.server or references SUPABASE_SERVICE_ROLE_KEY", () => {
      const source = readFileSync(
        path.resolve(process.cwd(), "src/lib/supabase/browser.ts"),
        "utf8"
      );

      expect(source).not.toContain("env.server");
      expect(source).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    });
  });

  describe("server client (src/lib/supabase/server.ts)", () => {
    it("uses async cookies() and public anon credentials only", async () => {
      process.env.NEXT_PUBLIC_SUPABASE_URL = TEST_SUPABASE_URL;
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = TEST_ANON_KEY;
      process.env.SUPABASE_SERVICE_ROLE_KEY = TEST_SERVICE_ROLE_KEY;

      const cookieGetAll = vi.fn().mockReturnValue([{ name: "sb-token", value: "abc" }]);
      const cookieSet = vi.fn();
      mockCookies.mockResolvedValue({ getAll: cookieGetAll, set: cookieSet });

      const fakeClient = { kind: "server-client" };
      mockCreateServerClient.mockReturnValue(fakeClient);

      const client = await createSupabaseServerClient();

      expect(client).toBe(fakeClient);
      expect(mockCookies).toHaveBeenCalledTimes(1);
      expect(mockCreateServerClient).toHaveBeenCalledTimes(1);

      const [url, key, options] = mockCreateServerClient.mock.calls[0] as [
        string,
        string,
        {
          cookies: {
            getAll: () => Array<{ name: string; value: string }>;
            setAll: (
              cookiesToSet: Array<{
                name: string;
                value: string;
                options?: Record<string, unknown>;
              }>
            ) => void;
          };
        },
      ];

      expect(url).toBe(TEST_SUPABASE_URL);
      expect(key).toBe(TEST_ANON_KEY);
      expect(options.cookies.getAll()).toEqual([{ name: "sb-token", value: "abc" }]);

      options.cookies.setAll([{ name: "sb-refresh", value: "xyz", options: { path: "/" } }]);
      expect(cookieSet).toHaveBeenCalledWith("sb-refresh", "xyz", { path: "/" });
    });

    it("ignores only Next.js read-only Server Component cookie errors and rethrows unrelated errors", async () => {
      process.env.NEXT_PUBLIC_SUPABASE_URL = TEST_SUPABASE_URL;
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = TEST_ANON_KEY;

      const readOnlyError = new Error(
        "Cookies can only be modified in a Server Action or Route Handler."
      );
      const unrelatedError = new Error("Unexpected cookie serialization failure");

      const cookieSet = vi
        .fn()
        .mockImplementationOnce(() => {
          throw readOnlyError;
        })
        .mockImplementationOnce(() => {
          throw unrelatedError;
        });

      mockCookies.mockResolvedValue({ getAll: vi.fn().mockReturnValue([]), set: cookieSet });
      mockCreateServerClient.mockReturnValue({});

      await createSupabaseServerClient();

      const [, , options] = mockCreateServerClient.mock.calls[0] as [
        string,
        string,
        {
          cookies: {
            setAll: (
              cookiesToSet: Array<{
                name: string;
                value: string;
                options?: Record<string, unknown>;
              }>
            ) => void;
          };
        },
      ];

      expect(() =>
        options.cookies.setAll([{ name: "a", value: "1", options: { path: "/" } }])
      ).not.toThrow();

      expect(() =>
        options.cookies.setAll([{ name: "b", value: "2", options: { path: "/" } }])
      ).toThrow("Unexpected cookie serialization failure");
    });

    it("enforces server-only guard and never references SUPABASE_SERVICE_ROLE_KEY", () => {
      const source = readFileSync(
        path.resolve(process.cwd(), "src/lib/supabase/server.ts"),
        "utf8"
      );

      expect(source.startsWith('import "server-only";')).toBe(true);
      expect(source).not.toContain("env.server");
      expect(source).not.toContain("getSupabaseServiceRoleKey");
    });
  });

  describe("restricted RPC writer (src/lib/supabase/rpc-writer.ts)", () => {
    it("exports only allow-listed RPC wrappers and never exports a raw Supabase client", () => {
      const exportedKeys = Object.keys(rpcWriter).sort();

      expect(exportedKeys).toEqual([
        "ALLOWED_SERVER_RPCS",
        "callCheckRateLimit",
        "callSubmitMosqueSubmission",
        "callSubmitPublicPledge",
        "callSubmitSelfReportedCheckin",
      ]);
      expect(rpcWriter.ALLOWED_SERVER_RPCS).toEqual([
        "submit_public_pledge",
        "submit_self_reported_checkin",
        "check_rate_limit",
        "submit_mosque_submission",
      ]);

      const source = readFileSync(
        path.resolve(process.cwd(), "src/lib/supabase/rpc-writer.ts"),
        "utf8"
      );
      expect(source.startsWith('import "server-only";')).toBe(true);
      expect(source).not.toContain(".from(");
    });

    it("calls submit_public_pledge via non-persistent service-role client", async () => {
      process.env.NEXT_PUBLIC_SUPABASE_URL = TEST_SUPABASE_URL;
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = TEST_ANON_KEY;
      process.env.SUPABASE_SERVICE_ROLE_KEY = TEST_SERVICE_ROLE_KEY;

      const mockRpc = vi.fn().mockResolvedValue({
        data: [{ serial_number: 42, start_date: "2026-12-06" }],
        error: null,
      });
      mockCreateClient.mockReturnValue({ rpc: mockRpc });

      const args = {
        p_display_label: null,
        p_participant_group: "child_with_guardian" as const,
        p_guardian_confirmed: true,
        p_district_code: "dhaka",
        p_upazila_code: "dhanmondi",
        p_mosque_id: null,
        p_dedupe_hash: "a".repeat(64),
        p_is_public_wall_visible: true,
      };

      const result = await rpcWriter.callSubmitPublicPledge(args);

      expect(mockCreateClient).toHaveBeenCalledWith(TEST_SUPABASE_URL, TEST_SERVICE_ROLE_KEY, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      expect(mockRpc).toHaveBeenCalledWith("submit_public_pledge", args);
      expect(result).toEqual({
        data: { serial_number: 42, start_date: "2026-12-06" },
        error: null,
      });
    });

    it("calls submit_self_reported_checkin and fails cleanly when service-role key is absent", async () => {
      process.env.NEXT_PUBLIC_SUPABASE_URL = TEST_SUPABASE_URL;
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = TEST_ANON_KEY;

      const args = {
        p_district_code: "dhaka",
        p_upazila_code: "dhanmondi",
        p_mosque_id: null,
        p_pledge_id: null,
        p_dedupe_hash: "b".repeat(64),
      };

      await expect(rpcWriter.callSubmitSelfReportedCheckin(args)).rejects.toThrow(
        /SUPABASE_SERVICE_ROLE_KEY/
      );

      process.env.SUPABASE_SERVICE_ROLE_KEY = TEST_SERVICE_ROLE_KEY;
      const mockRpc = vi.fn().mockResolvedValue({
        data: [
          {
            prayer_date: "2026-12-06",
            district_code: "dhaka",
            verification_type: "self_reported",
          },
        ],
        error: null,
      });
      mockCreateClient.mockReturnValue({ rpc: mockRpc });

      const result = await rpcWriter.callSubmitSelfReportedCheckin(args);

      expect(mockRpc).toHaveBeenCalledWith("submit_self_reported_checkin", args);
      expect(result).toEqual({
        data: {
          prayer_date: "2026-12-06",
          district_code: "dhaka",
          verification_type: "self_reported",
        },
        error: null,
      });
    });
  });
});
