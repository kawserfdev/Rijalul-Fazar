import { describe, expect, it } from "vitest";
import { parseSerialNumber, sanitizeLinkInput, shapeAccountPledge } from "@/lib/user-account";

describe("user account phase 2 shaping", () => {
  it("parses Bangla and ASCII serial labels", () => {
    expect(parseSerialNumber("রিজালুল ফজর #১২")).toBe(12);
    expect(parseSerialNumber("#7")).toBe(7);
    expect(parseSerialNumber(null)).toBeNull();
    expect(parseSerialNumber("no serial")).toBeNull();
  });

  it("strips child serial/label/district from account pledge", () => {
    const shaped = shapeAccountPledge({
      participant_group: "child_with_guardian",
      start_date: "2026-12-22",
      serial_number: 99,
      display_label: "কিশোর মুসল্লি",
      district_code: "dhaka",
    });
    expect(shaped).toEqual({
      participantGroup: "child_with_guardian",
      startDate: "2026-12-22",
      serialLabel: null,
      label: null,
      districtCode: null,
    });
  });

  it("keeps non-child serial linkage fields", () => {
    const shaped = shapeAccountPledge({
      participant_group: "youth",
      start_date: "2026-12-22",
      serial_number: 5,
      display_label: "ফজরের পথিক",
      district_code: "dhaka",
    });
    expect(shaped?.serialLabel).toBe("রিজালুল ফজর #5");
    expect(shaped?.districtCode).toBe("dhaka");
  });

  it("sanitizeLinkInput drops child serial/district and rejects bad input", () => {
    expect(
      sanitizeLinkInput({
        participantGroup: "child_with_guardian",
        startDate: "2026-12-22",
        serialLabel: "#৯৯",
        districtCode: "dhaka",
      })
    ).toEqual({
      participantGroup: "child_with_guardian",
      startDate: "2026-12-22",
      serialNumber: null,
      districtCode: null,
    });
    expect(
      sanitizeLinkInput({
        participantGroup: "bogus",
        startDate: "2026-12-22",
        serialLabel: null,
        districtCode: null,
      })
    ).toBeNull();
    expect(
      sanitizeLinkInput({
        participantGroup: "adult",
        startDate: "22-12-2026",
        serialLabel: null,
        districtCode: null,
      })
    ).toBeNull();
  });
});
