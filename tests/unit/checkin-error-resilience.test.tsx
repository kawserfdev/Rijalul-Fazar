import { describe, expect, it } from "vitest";
import { isChunkLoadError } from "@/app/error";
import { sanitizeTotals, sanitizeTrends } from "@/app/checkin/CheckinClient";

describe("checkin error resilience", () => {
  it("detects stale chunk errors after a deploy", () => {
    const e = new Error("Loading chunk 123 failed");
    e.name = "ChunkLoadError";
    expect(isChunkLoadError(e)).toBe(true);
    expect(isChunkLoadError(new Error("Failed to load chunk /_next/x.js"))).toBe(true);
    expect(isChunkLoadError(new Error("boom"))).toBe(false);
  });

  it("sanitizes malformed totals instead of crashing render", () => {
    expect(sanitizeTotals(undefined)).toEqual([]);
    expect(sanitizeTotals("nope")).toEqual([]);
    expect(
      sanitizeTotals([
        { districtCode: "dhaka", selfReportedCount: 7, suppressed: false },
        { districtCode: 5, selfReportedCount: 1 },
        null,
        { districtCode: "khulna", selfReportedCount: "x", suppressed: true },
      ])
    ).toEqual([
      { districtCode: "dhaka", selfReportedCount: 7, suppressed: false },
      { districtCode: "khulna", selfReportedCount: 0, suppressed: true },
    ]);
  });

  it("sanitizes malformed trends", () => {
    expect(sanitizeTrends(null)).toEqual([]);
    expect(
      sanitizeTrends([{ date: "2026-12-22", selfReportedCount: 0, suppressed: true }, {}])
    ).toEqual([{ date: "2026-12-22", selfReportedCount: 0, suppressed: true }]);
  });
});
