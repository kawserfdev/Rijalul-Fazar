import { describe, expect, it } from "vitest";
import {
  buildCampaignCalendar,
  buildPdfFromJpegPages,
  buildPdfReportSections,
  dhakaLocalToIso,
  filterDueAnnouncements,
  isAnnouncementDue,
  isCampaignDue,
  isConfirmablePrayerDate,
  isoToDhakaLocal,
  parseMosqueQrCode,
  shapeVerifiedAttendance,
  sponsorLogoFileError,
  validateSponsorLogoUrl,
  verifiedAttendanceSchema,
  volunteerInputSchema,
  type SchedulableAnnouncement,
} from "@/lib/dashboard-functionality";
import { shapeSevenDayCheckins } from "@/lib/dashboard-chart";
import { buildAggregateCsv, validateCampaignInput, validateSponsorInput } from "@/lib/admin/phase2";

describe("QR / manual mosque code parsing", () => {
  it("parses the mosque QR URL, RF: code and bare slug", () => {
    expect(
      parseMosqueQrCode(
        "https://rijalul-fajr-theta.vercel.app/checkin?mosque=dhaka-mohammadpur-1&source=qr"
      )
    ).toBe("dhaka-mohammadpur-1");
    expect(parseMosqueQrCode("RF:dhaka-mohammadpur-1")).toBe("dhaka-mohammadpur-1");
    expect(parseMosqueQrCode("  dhaka-mohammadpur-1  ")).toBe("dhaka-mohammadpur-1");
  });

  it("rejects foreign URLs, other paths and free text", () => {
    expect(parseMosqueQrCode("https://example.com/pledge?mosque=dhaka-1")).toBeNull();
    expect(parseMosqueQrCode("https://example.com/checkin")).toBeNull();
    expect(parseMosqueQrCode("আমার নাম রহিম, ফোন ০১৭...")).toBeNull();
    expect(parseMosqueQrCode("")).toBeNull();
    expect(parseMosqueQrCode("javascript:alert(1)")).toBeNull();
  });
});

describe("verified attendance separation", () => {
  const rows = [
    {
      mosque_id: "m1",
      prayer_date: "2026-12-22",
      teen_count: 5,
      youth_count: 10,
      adult_count: 20,
      guardian_count: 4,
      child_with_guardian_count: 6,
    },
    {
      mosque_id: "m2",
      prayer_date: "2026-12-21",
      teen_count: 0,
      youth_count: 3,
      adult_count: 7,
      guardian_count: 0,
      child_with_guardian_count: 0,
    },
  ];

  it("shapes verified totals alone, with null when unavailable", () => {
    const summary = shapeVerifiedAttendance(rows, "2026-12-22");
    expect(summary.todayTotal).toBe(45);
    expect(summary.allTimeTotal).toBe(55);
    expect(summary.byMosqueToday.get("m1")).toBe(45);
    expect(shapeVerifiedAttendance(null, "2026-12-22").todayTotal).toBeNull();
    expect(shapeVerifiedAttendance([], "2026-12-22").todayTotal).toBe(0);
  });

  it("never merges verified into the self-reported seven-day series", () => {
    const selfRows = Array.from({ length: 10 }, () => ({
      prayer_date: "2026-12-22",
      verification_type: "self_reported",
    }));
    const points = shapeSevenDayCheckins(selfRows, "2026-12-22", [
      { prayer_date: "2026-12-22", count: 45 },
    ]);
    const today = points[points.length - 1];
    expect(today?.selfReported).toBe(10);
    expect(today?.verifiedMosque).toBe(45);
  });

  it("validates aggregate counts and rejects empty or child-identity payloads", () => {
    const base = {
      mosqueId: "11111111-1111-4111-8111-111111111111",
      prayerDate: "2026-12-22",
      source: "qr" as const,
      code: "dhaka-mohammadpur-1",
      counts: { teen: 1, youth: 2, adult: 3, guardian: 1, child_with_guardian: 2 },
    };
    expect(verifiedAttendanceSchema.safeParse(base).success).toBe(true);
    expect(
      verifiedAttendanceSchema.safeParse({
        ...base,
        counts: { teen: 0, youth: 0, adult: 0, guardian: 0, child_with_guardian: 0 },
      }).success
    ).toBe(false);
    expect(
      verifiedAttendanceSchema.safeParse({
        ...base,
        counts: { ...base.counts, adult: -1 },
      }).success
    ).toBe(false);
    expect(
      verifiedAttendanceSchema.safeParse({
        ...base,
        counts: { ...base.counts, child_with_guardian: 10001 },
      }).success
    ).toBe(false);
  });
});

describe("verified attendance date window", () => {
  it("allows today and the last 7 days, never the future", () => {
    expect(isConfirmablePrayerDate("2026-12-22", "2026-12-22")).toBe(true);
    expect(isConfirmablePrayerDate("2026-12-15", "2026-12-22")).toBe(true);
    expect(isConfirmablePrayerDate("2026-12-14", "2026-12-22")).toBe(false);
    expect(isConfirmablePrayerDate("2026-12-23", "2026-12-22")).toBe(false);
    expect(isConfirmablePrayerDate("22-12-2026", "2026-12-22")).toBe(false);
  });
});

describe("announcement scheduling filter", () => {
  const now = new Date("2026-12-22T12:00:00.000Z");
  const make = (over: Partial<SchedulableAnnouncement>): SchedulableAnnouncement => ({
    id: "a",
    title: "ঘোষণা",
    body: "বিবরণ",
    scheduled_at: "2026-12-22T11:00:00.000Z",
    is_active: true,
    created_at: "2026-12-22T10:00:00.000Z",
    ...over,
  });

  it("shows only active announcements whose time is due", () => {
    expect(isAnnouncementDue(make({}), now)).toBe(true);
    expect(isAnnouncementDue(make({ scheduled_at: "2026-12-23T00:00:00.000Z" }), now)).toBe(false);
    expect(isAnnouncementDue(make({ is_active: false }), now)).toBe(false);
    const due = filterDueAnnouncements(
      [
        make({ id: "past" }),
        make({ id: "future", scheduled_at: "2026-12-25T00:00:00.000Z" }),
        make({ id: "off", is_active: false }),
      ],
      now
    );
    expect(due.map((item) => item.id)).toEqual(["past"]);
  });

  it("campaign banner waits for scheduled_at; null means immediate", () => {
    expect(isCampaignDue(null, now)).toBe(true);
    expect(isCampaignDue("2026-12-22T11:59:00.000Z", now)).toBe(true);
    expect(isCampaignDue("2026-12-22T12:01:00.000Z", now)).toBe(false);
  });

  it("converts Asia/Dhaka wall time to UTC and back", () => {
    expect(dhakaLocalToIso("2026-12-23T05:00")).toBe("2026-12-22T23:00:00.000Z");
    expect(isoToDhakaLocal("2026-12-22T23:00:00.000Z")).toBe("2026-12-23T05:00");
    expect(dhakaLocalToIso("")).toBeNull();
    expect(dhakaLocalToIso("tomorrow")).toBeNull();
  });

  it("campaign input carries scheduledAt and rejects bad schedule text", () => {
    const input = validateCampaignInput({
      title: "৪০ দিনের ক্যাম্পেইন",
      announcement: "ঘোষণা",
      startDate: "2026-12-22",
      endDate: "2027-01-30",
      isActive: true,
      scheduledAtLocal: "2026-12-23T05:00",
    });
    expect(input?.scheduledAt).toBe("2026-12-22T23:00:00.000Z");
    expect(
      validateCampaignInput({
        title: "৪০ দিনের ক্যাম্পেইন",
        announcement: "",
        startDate: "",
        endDate: "",
        isActive: true,
        scheduledAtLocal: "not-a-date",
      })
    ).toBeNull();
  });
});

describe("campaign calendar", () => {
  it("builds the 40-day calendar with past/today/future states", () => {
    const days = buildCampaignCalendar("2026-12-22", "2027-01-30", "2026-12-22");
    expect(days).toHaveLength(40);
    expect(days[0]).toMatchObject({ date: "2026-12-22", dayNumber: 1, state: "today" });
    expect(days[39]).toMatchObject({ date: "2027-01-30", dayNumber: 40, state: "future" });
    const later = buildCampaignCalendar("2026-12-22", "2027-01-30", "2027-01-15");
    expect(later[0]?.state).toBe("past");
    expect(later.find((day) => day.state === "today")?.dayNumber).toBe(25);
  });

  it("returns empty for missing or invalid dates instead of inventing a schedule", () => {
    expect(buildCampaignCalendar(null, null, "2026-12-22")).toEqual([]);
    expect(buildCampaignCalendar("2027-01-30", "2026-12-22", "2026-12-22")).toEqual([]);
  });
});

describe("volunteers and sponsor logo validation", () => {
  it("validates volunteer input", () => {
    expect(
      volunteerInputSchema.safeParse({
        mosqueId: null,
        name: "আব্দুল্লাহ",
        roleLabel: "জাগরণ দল",
        contactPrivate: null,
      }).success
    ).toBe(true);
    expect(
      volunteerInputSchema.safeParse({
        mosqueId: "not-a-uuid",
        name: "আ",
        roleLabel: "",
        contactPrivate: null,
      }).success
    ).toBe(false);
  });

  it("accepts only https logo URLs without credentials", () => {
    expect(validateSponsorLogoUrl("https://example.com/logo.png")).toBe(
      "https://example.com/logo.png"
    );
    expect(validateSponsorLogoUrl("http://example.com/logo.png")).toBeNull();
    expect(validateSponsorLogoUrl("https://user:pass@example.com/logo.png")).toBeNull();
    expect(validateSponsorLogoUrl("not a url")).toBeNull();
    expect(
      validateSponsorInput({
        name: "পৃষ্ঠপোষক",
        note: "",
        amount: "",
        isActive: true,
        logoUrl: "http://example.com/logo.png",
      })
    ).toBeNull();
  });

  it("rejects oversized or non-image logo files", () => {
    expect(sponsorLogoFileError({ type: "image/png", size: 1000 })).toBeNull();
    expect(sponsorLogoFileError({ type: "image/svg+xml", size: 1000 })).toBe("logo-invalid");
    expect(sponsorLogoFileError({ type: "image/png", size: 3 * 1024 * 1024 })).toBe("logo-invalid");
  });
});

describe("PDF report shaping and bytes", () => {
  const input = {
    generatedAtIso: "2026-12-22T12:00:00.000Z",
    totalPledges: 120,
    childPledgeCount: 3,
    todayCheckinsSelfReported: 40,
    todayVerifiedAttendance: 45,
    verifiedMosques: 10,
    pendingMosques: 2,
    districtStats: [{ district_code: "dhaka", pledges: null, todayCheckins: 9 }],
    mosques: [
      {
        name_bn: "টেস্ট মসজিদ",
        district_code: "dhaka",
        upazila_code: "mohammadpur",
        verification_status: "verified",
        is_active: true,
      },
    ],
    districtName: (code: string) => (code === "dhaka" ? "ঢাকা" : code),
  };

  it("keeps self-reported and verified on separate labelled lines, suppressing small counts", () => {
    const sections = buildPdfReportSections(input);
    const text = sections.flatMap((section) => section.lines).join("\n");
    expect(text).toContain("স্ব-প্রতিবেদিত (যাচাইকৃত হাজিরা নয়): ৪০");
    expect(text).toContain("মসজিদ-যাচাইকৃত হাজিরা (আলাদা হিসাব): ৪৫");
    expect(text).toContain("শিশু অঙ্গীকার (শুধু সমষ্টিগত সংখ্যা): <৫ (গোপন)");
    expect(text).not.toContain("৮৫");
  });

  it("says honestly when verified data is unavailable", () => {
    const sections = buildPdfReportSections({ ...input, todayVerifiedAttendance: null });
    const text = sections.flatMap((section) => section.lines).join("\n");
    expect(text).toContain("migration বাকি");
  });

  it("builds a structurally valid PDF with correct xref offsets", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
    const pdf = buildPdfFromJpegPages([
      { jpeg, width: 1240, height: 1754 },
      { jpeg, width: 1240, height: 1754 },
    ]);
    const text = new TextDecoder("latin1").decode(pdf);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Count 2");
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    // Every xref offset must point at its object header.
    const xrefStart = text.indexOf("xref\n");
    const lines = text.slice(xrefStart).split("\n");
    const count = Number(lines[1]?.split(" ")[1]);
    for (let id = 1; id < count; id += 1) {
      const offset = Number(lines[2 + id]?.slice(0, 10));
      expect(text.slice(offset, offset + `${id} 0 obj`.length)).toBe(`${id} 0 obj`);
    }
    expect(() => buildPdfFromJpegPages([])).toThrow();
  });

  it("CSV carries verified as its own suppressed line", () => {
    const csv = buildAggregateCsv({ ...input, districtStats: input.districtStats });
    expect(csv).toContain("today_verified_attendance_mosque_confirmed,45");
    expect(csv).toContain("separate from self-reported");
    const pending = buildAggregateCsv({ ...input, todayVerifiedAttendance: null });
    expect(pending).toContain("today_verified_attendance_mosque_confirmed,,");
    expect(pending).toContain("migration pending");
  });
});
