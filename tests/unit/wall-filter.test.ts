import { describe, expect, it } from "vitest";
import { filterWallEntries, pledgeDay, type WallEntry } from "@/lib/wall";

const entries: WallEntry[] = [
  {
    serialNumber: 1,
    label: "ফজরের পথিক",
    districtCode: "dhaka",
    startDate: "2026-12-20",
    participantGroup: "adult",
  },
  {
    serialNumber: 2,
    label: "সচেতন অভিভাবক",
    districtCode: "khulna",
    startDate: "2026-11-01",
    participantGroup: "guardian",
  },
];
const today = new Date("2026-12-22T06:00:00+06:00");

describe("pledgeDay", () => {
  it("counts 1-based and caps at 40", () => {
    expect(pledgeDay("2026-12-22", today)).toBe(1);
    expect(pledgeDay("2026-11-01", today)).toBe(40);
    expect(pledgeDay("2027-01-01", today)).toBeNull();
  });
});

describe("filterWallEntries", () => {
  it("filters by district, group and status", () => {
    expect(
      filterWallEntries(entries, { district: "dhaka", group: "all", status: "all" }, today)
    ).toHaveLength(1);
    expect(
      filterWallEntries(
        entries,
        { district: "all", group: "guardian", status: "completed" },
        today
      )[0]?.serialNumber
    ).toBe(2);
    expect(
      filterWallEntries(entries, { district: "all", group: "all", status: "ongoing" }, today)[0]
        ?.serialNumber
    ).toBe(1);
  });
});
