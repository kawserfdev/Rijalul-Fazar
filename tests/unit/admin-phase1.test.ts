import { describe, expect, it } from "vitest";
import {
  isValidJamaatTime,
  shapeDistrictStats,
  slugifyMosque,
  suppressSmallCount,
} from "@/lib/admin/shaping";

describe("super admin phase 1 shaping", () => {
  it("suppresses counts 1-4, shows 0 and 5+", () => {
    expect(suppressSmallCount(0)).toBe(0);
    expect(suppressSmallCount(4)).toBeNull();
    expect(suppressSmallCount(5)).toBe(5);
  });
  it("aggregates district stats with suppression", () => {
    const pledges = Array.from({ length: 6 }, () => ({ district_code: "dhaka" }));
    const stats = shapeDistrictStats(pledges, [
      { district_code: "dhaka", self_reported_count: 3 },
      { district_code: "khulna", self_reported_count: 9 },
    ]);
    expect(stats.find((s) => s.district_code === "dhaka")).toEqual({
      district_code: "dhaka",
      pledges: 6,
      todayCheckins: null,
    });
    expect(stats.find((s) => s.district_code === "khulna")?.todayCheckins).toBe(9);
  });
  it("slugifies and validates jamaat time", () => {
    expect(slugifyMosque("Baitus Salam Jame Masjid!", "dhaka")).toBe("baitus-salam-jame-masjid");
    expect(slugifyMosque("", "dhaka")).toBe("dhaka-mosque");
    expect(isValidJamaatTime("05:30")).toBe(true);
    expect(isValidJamaatTime("25:30")).toBe(false);
  });
});
