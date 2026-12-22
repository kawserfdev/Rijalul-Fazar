import { describe, expect, it } from "vitest";
import { buildAggregateCsv, validateCampaignInput, validateSponsorInput } from "@/lib/admin/phase2";

describe("super admin phase 2", () => {
  it("validates campaign input", () => {
    expect(
      validateCampaignInput({
        title: " ৪০ দিনের ফজর ক্যাম্পেইন ",
        announcement: "ঘোষণা",
        startDate: "2027-01-01",
        endDate: "2027-02-09",
        isActive: true,
      })
    ).toEqual({
      title: "৪০ দিনের ফজর ক্যাম্পেইন",
      announcement: "ঘোষণা",
      startDate: "2027-01-01",
      endDate: "2027-02-09",
      isActive: true,
      scheduledAt: null,
    });
    expect(
      validateCampaignInput({
        title: "x",
        announcement: "",
        startDate: "",
        endDate: "",
        isActive: false,
      })
    ).toBeNull();
    expect(
      validateCampaignInput({
        title: "ঠিক আছে",
        announcement: "",
        startDate: "2027-02-09",
        endDate: "2027-01-01",
        isActive: false,
      })
    ).toBeNull();
  });

  it("validates sponsor input with optional transparent amount", () => {
    expect(
      validateSponsorInput({ name: "আল-আমিন ফাউন্ডেশন", note: "", amount: "50,000", isActive: true })
    ).toEqual({
      name: "আল-আমিন ফাউন্ডেশন",
      note: null,
      amountBdt: 50000,
      isActive: true,
      logoUrl: null,
    });
    expect(
      validateSponsorInput({ name: "নাম", note: "", amount: "", isActive: false })?.amountBdt
    ).toBeNull();
    expect(
      validateSponsorInput({ name: "নাম", note: "", amount: "-5", isActive: true })
    ).toBeNull();
  });

  it("builds aggregate CSV without contacts or child rows, suppressing small counts", () => {
    const csv = buildAggregateCsv({
      generatedAtIso: "2026-12-21T00:00:00.000Z",
      totalPledges: 120,
      childPledgeCount: 3,
      todayCheckinsSelfReported: 40,
      verifiedMosques: 10,
      pendingMosques: 2,
      districtStats: [{ district_code: "dhaka", pledges: null, todayCheckins: 9 }],
      mosques: [
        {
          name_bn: 'মসজিদ, "টেস্ট"',
          district_code: "dhaka",
          upazila_code: "mohammadpur",
          verification_status: "verified",
          is_active: true,
        },
      ],
    });
    expect(csv).toContain("today_checkins_self_reported,40");
    expect(csv).toContain("self-reported, not verified attendance");
    expect(csv).toContain("child_pledges_aggregate,,");
    expect(csv).toContain("dhaka,,9");
    expect(csv).toContain('"মসজিদ, ""টেস্ট"""');
    expect(csv).not.toContain("organizer");
    expect(csv).not.toContain("contact");
  });
});
