import { describe, expect, it } from "vitest";
import { mosqueSubmissionSchema } from "@/lib/validation/mosque";

describe("mosqueSubmissionSchema", () => {
  const valid = {
    nameBn: "বাইতুল মোকাররম জামে মসজিদ",
    districtCode: "dhaka",
    upazilaCode: "paltan",
    areaLabelBn: null,
    organizerContact: "organizer@example.com",
  };

  it("accepts a valid submission", () => {
    expect(mosqueSubmissionSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects unknown districts and unknown fields", () => {
    expect(
      mosqueSubmissionSchema.safeParse({ ...valid, districtCode: "not-a-district" }).success
    ).toBe(false);
    expect(
      mosqueSubmissionSchema.safeParse({ ...valid, verificationStatus: "verified" }).success
    ).toBe(false);
  });
});
