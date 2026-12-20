import { describe, expect, it } from "vitest";
import { DISTRICTS, districtNameBn, isDistrictCode } from "@/lib/districts";

describe("DISTRICTS", () => {
  it("contains exactly 64 districts with unique codes and Bangla names", () => {
    expect(DISTRICTS).toHaveLength(64);
    expect(new Set(DISTRICTS.map((district) => district.code)).size).toBe(64);
    expect(new Set(DISTRICTS.map((district) => district.nameBn)).size).toBe(64);
  });

  it("uses slug codes matching the district_code schema format", () => {
    for (const district of DISTRICTS) {
      expect(district.code).toMatch(/^[a-z0-9_-]{2,40}$/);
    }
  });

  it("resolves known codes and rejects unknown values", () => {
    expect(isDistrictCode("dhaka")).toBe(true);
    expect(isDistrictCode("ঢাকা")).toBe(false);
    expect(isDistrictCode("not-a-district")).toBe(false);
    expect(districtNameBn("habiganj")).toBe("হবিগঞ্জ");
  });
});
