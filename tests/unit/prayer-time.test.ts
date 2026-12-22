import { describe, expect, it } from "vitest";
import { approxDhakaFajr, nextApproxDhakaFajr, toBanglaDigits } from "@/lib/prayer-time";

describe("approx Dhaka Fajr", () => {
  it("falls in the early morning in Dhaka time", () => {
    const fajr = approxDhakaFajr(2026, 12, 22);
    const dhakaHour = new Date(fajr.getTime() + 6 * 3600000).getUTCHours();
    expect(dhakaHour).toBeGreaterThanOrEqual(4);
    expect(dhakaHour).toBeLessThanOrEqual(6);
  });

  it("next Fajr is always in the future", () => {
    const now = new Date("2026-12-22T08:00:00Z");
    expect(nextApproxDhakaFajr(now).getTime()).toBeGreaterThan(now.getTime());
  });

  it("converts digits to Bangla", () => {
    expect(toBanglaDigits("5:01")).toBe("৫:০১");
  });
});
