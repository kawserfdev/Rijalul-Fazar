// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { demoDistrictTotals, demoNextPledgeSerial, demoRecordCheckin } from "@/lib/demo-store";

describe("demo store", () => {
  it("records a check-in once per token per day", () => {
    const token = `token-${Math.random().toString(36).slice(2)}-checkin`;
    expect(demoRecordCheckin(token, "2026-12-20", "dhaka")).toBe(true);
    expect(demoRecordCheckin(token, "2026-12-20", "dhaka")).toBe(false);
    expect(demoRecordCheckin(token, "2026-12-21", "dhaka")).toBe(true);
    const totals = demoDistrictTotals("2026-12-20");
    expect(totals.find((entry) => entry.districtCode === "dhaka")?.total).toBeGreaterThanOrEqual(1);
  });

  it("issues preview serials once per token per day", () => {
    const token = `token-${Math.random().toString(36).slice(2)}-pledge`;
    const first = demoNextPledgeSerial(token, "2026-12-20");
    expect(first).not.toBeNull();
    expect(demoNextPledgeSerial(token, "2026-12-20")).toBeNull();
    expect(demoNextPledgeSerial(token, "2026-12-21")).toBe((first ?? 0) + 1);
  });
});
