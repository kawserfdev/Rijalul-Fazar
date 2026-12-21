// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { GET } from "@/app/api/pledge-wall/route";

// No Supabase env in tests => demo mode => honestly empty wall.
describe("GET /api/pledge-wall", () => {
  it("demo mode returns empty entries, no fabricated pledges", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.mode).toBe("demo");
    expect(body.entries).toEqual([]);
  });
});
