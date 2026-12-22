import { describe, expect, it } from "vitest";
import { certificateEligibility } from "@/lib/certificate";

describe("certificate eligibility (Module 4)", () => {
  it("never offers a certificate for a child pledge", () => {
    expect(certificateEligibility({ isChild: true, isComplete: true })).toBe("none");
    expect(certificateEligibility({ isChild: true, isComplete: false })).toBe("none");
  });

  it("offers download only after 40 days, honest preview before", () => {
    expect(certificateEligibility({ isChild: false, isComplete: true })).toBe("download");
    expect(certificateEligibility({ isChild: false, isComplete: false })).toBe("preview");
  });
});
