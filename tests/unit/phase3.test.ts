import { describe, expect, it } from "vitest";
import {
  buildMosqueQrUrl,
  buildWakeUpInviteText,
  buildWakeUpInviteUrl,
  isValidMosqueSlug,
  shapeQrAggregates,
} from "@/lib/phase3";
import { selfReportedCheckinInputSchema } from "@/lib/validation/schemas";

describe("phase3 wake-up invites", () => {
  it("builds invite URL without personal data", () => {
    expect(buildWakeUpInviteUrl("https://example.org/")).toBe("https://example.org/wake-up");
    const text = buildWakeUpInviteText("https://example.org");
    expect(text).toContain("https://example.org/wake-up");
    expect(text).not.toMatch(/01[3-9]\d{8}/); // no phone numbers
    expect(text).toContain("অভিভাবকের সঙ্গে");
  });
});

describe("phase3 mosque QR", () => {
  it("builds QR check-in URL with slug and source", () => {
    expect(buildMosqueQrUrl("https://example.org/", "baitus-salam-jame-masjid")).toBe(
      "https://example.org/checkin?mosque=baitus-salam-jame-masjid&source=qr"
    );
  });

  it("validates slugs strictly", () => {
    expect(isValidMosqueSlug("baitus-salam-1")).toBe(true);
    expect(isValidMosqueSlug("../admin")).toBe(false);
    expect(isValidMosqueSlug("A B")).toBe(false);
    expect(isValidMosqueSlug("")).toBe(false);
  });

  it("shapes per-mosque aggregates with today split", () => {
    const shaped = shapeQrAggregates(
      [
        { mosque_id: "a", prayer_date: "2026-12-21" },
        { mosque_id: "a", prayer_date: "2026-12-20" },
        { mosque_id: "b", prayer_date: "2026-12-21" },
      ],
      "2026-12-21"
    );
    expect(shaped.total).toBe(3);
    expect(shaped.today).toBe(2);
    expect(shaped.byMosque[0]).toEqual({ mosqueId: "a", total: 2, today: 1 });
  });
});

describe("checkin source schema", () => {
  const base = {
    districtCode: "dhaka",
    upazilaCode: "mohammadpur",
    mosqueId: null,
    pledgeId: null,
    clientToken: "abcdefghijklmnop",
  };

  it("defaults source to web and accepts qr", () => {
    expect(selfReportedCheckinInputSchema.parse(base).source).toBe("web");
    expect(selfReportedCheckinInputSchema.parse({ ...base, source: "qr" }).source).toBe("qr");
  });

  it("rejects spoofed verification claims", () => {
    expect(selfReportedCheckinInputSchema.safeParse({ ...base, source: "verified" }).success).toBe(
      false
    );
    expect(
      selfReportedCheckinInputSchema.safeParse({ ...base, verificationType: "verified" }).success
    ).toBe(false);
  });
});
