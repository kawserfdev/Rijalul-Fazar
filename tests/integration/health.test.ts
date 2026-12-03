import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  it("returns 200 with minimal status and ISO timestamp only", async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["status", "timestamp"]);
    expect(body.status).toBe("ok");
    expect(typeof body.timestamp).toBe("string");
    expect(Number.isNaN(Date.parse(body.timestamp as string))).toBe(false);
  });

  it("does not leak environment variables, paths, or stack traces", async () => {
    const response = GET();
    const raw = await response.text();

    expect(raw).not.toContain("SUPABASE");
    expect(raw).not.toContain("DATABASE_URL");
    expect(raw).not.toContain("/Users/");
    expect(raw).not.toContain("stack");
  });
});
