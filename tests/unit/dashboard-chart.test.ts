import { describe, expect, it } from "vitest";
import {
  sevenDayStartIso,
  shapeParticipantGroups,
  shapeSevenDayCheckins,
} from "@/lib/dashboard-chart";

describe("7-day dashboard chart shaping", () => {
  it("builds the last 7 days ending today, oldest first", () => {
    expect(sevenDayStartIso("2026-12-22")).toBe("2026-12-16");
    const points = shapeSevenDayCheckins([], "2026-12-22");
    expect(points).toHaveLength(7);
    expect(points[0]?.date).toBe("2026-12-16");
    expect(points[6]?.date).toBe("2026-12-22");
    expect(points.every((p) => p.selfReported === 0 && p.verifiedMosque === 0)).toBe(true);
  });

  it("keeps self-reported and mosque-verified separate, never merged", () => {
    const rows = [
      ...Array.from({ length: 9 }, () => ({
        prayer_date: "2026-12-22",
        verification_type: "self_reported",
      })),
      ...Array.from({ length: 6 }, () => ({
        prayer_date: "2026-12-22",
        verification_type: "verified_mosque",
      })),
    ];
    const today = shapeSevenDayCheckins(rows, "2026-12-22")[6];
    expect(today?.selfReported).toBe(9);
    expect(today?.verifiedMosque).toBe(6);
  });

  it("suppresses small counts 1-4 in both series", () => {
    const rows = [
      ...Array.from({ length: 3 }, () => ({
        prayer_date: "2026-12-21",
        verification_type: "self_reported",
      })),
      { prayer_date: "2026-12-21", verification_type: "verified_mosque" },
    ];
    const point = shapeSevenDayCheckins(rows, "2026-12-22")[5];
    expect(point?.selfReported).toBeNull();
    expect(point?.verifiedMosque).toBeNull();
  });

  it("ignores rows outside the 7-day window", () => {
    const points = shapeSevenDayCheckins(
      Array.from({ length: 10 }, () => ({
        prayer_date: "2026-12-01",
        verification_type: "self_reported",
      })),
      "2026-12-22"
    );
    expect(points.every((p) => p.selfReported === 0)).toBe(true);
  });
});

describe("participant group aggregates", () => {
  it("aggregates by group with child pledges aggregate-only and small counts suppressed", () => {
    const rows = [
      ...Array.from({ length: 7 }, () => ({ participant_group: "youth" })),
      ...Array.from({ length: 2 }, () => ({ participant_group: "child_with_guardian" })),
    ];
    const shaped = shapeParticipantGroups(rows);
    expect(shaped.find((r) => r.group === "youth")?.count).toBe(7);
    const child = shaped.find((r) => r.group === "child_with_guardian");
    expect(child?.count).toBeNull();
    expect(child?.label).toContain("শুধু সমষ্টিগত");
    expect(shaped.find((r) => r.group === "adult")?.count).toBe(0);
  });
});
