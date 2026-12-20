// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildPledgeResponse } from "@/lib/pledge-response";

describe("buildPledgeResponse child suppression", () => {
  it("demo child gets no preview serial and no start date", () => {
    expect(
      buildPledgeResponse({
        mode: "demo",
        participantGroup: "child_with_guardian",
        serialLabel: "প্রিভিউ-০০০১",
        isPreviewSerial: true,
        startDate: "2026-12-21",
      })
    ).toEqual({ mode: "demo", serialLabel: null, isPreviewSerial: false, startDate: null });
  });

  it("supabase child gets no serial and no start date", () => {
    expect(
      buildPledgeResponse({
        mode: "supabase",
        participantGroup: "child_with_guardian",
        serialLabel: "#৪২",
        isPreviewSerial: false,
        startDate: "2026-12-21",
      })
    ).toEqual({ mode: "supabase", serialLabel: null, isPreviewSerial: false, startDate: null });
  });

  it("adult flow unchanged in both modes", () => {
    expect(
      buildPledgeResponse({
        mode: "demo",
        participantGroup: "adult",
        serialLabel: "প্রিভিউ-০০০১",
        isPreviewSerial: true,
        startDate: "2026-12-21",
      })
    ).toEqual({
      mode: "demo",
      serialLabel: "প্রিভিউ-০০০১",
      isPreviewSerial: true,
      startDate: "2026-12-21",
    });
    expect(
      buildPledgeResponse({
        mode: "supabase",
        participantGroup: "guardian",
        serialLabel: "#৪২",
        isPreviewSerial: false,
        startDate: "2026-12-21",
      }).startDate
    ).toBe("2026-12-21");
  });
});
