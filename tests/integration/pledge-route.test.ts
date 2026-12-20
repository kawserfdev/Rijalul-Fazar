// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { POST } from "@/app/api/pledge/route";

// No Supabase env in tests => demo mode.
function pledgeRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/pledge", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/pledge demo child suppression", () => {
  it("child_with_guardian demo response has no serial and no startDate", async () => {
    const res = await POST(
      pledgeRequest({
        participantGroup: "child_with_guardian",
        guardianConfirmed: true,
        districtCode: "dhaka",
        clientToken: "child-demo-token-0001",
      })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.mode).toBe("demo");
    expect(body.serialLabel).toBeNull();
    expect(body.isPreviewSerial).toBe(false);
    expect(body.startDate).toBeNull();
  });

  it("adult demo response still returns preview serial and startDate", async () => {
    const res = await POST(
      pledgeRequest({
        participantGroup: "adult",
        guardianConfirmed: false,
        districtCode: "dhaka",
        clientToken: "adult-demo-token-0001",
      })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(typeof body.serialLabel).toBe("string");
    expect(body.isPreviewSerial).toBe(true);
    expect(typeof body.startDate).toBe("string");
  });
});
