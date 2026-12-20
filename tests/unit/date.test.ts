import { describe, expect, it } from "vitest";
import { formatDateBn, formatPreviewSerial, formatSerial, toBanglaDigits } from "@/lib/date";

describe("date helpers", () => {
  it("converts digits to Bangla", () => {
    expect(toBanglaDigits(40)).toBe("৪০");
    expect(toBanglaDigits("2026")).toBe("২০২৬");
  });

  it("formats real and preview serials distinctly", () => {
    expect(formatSerial(15420)).toContain("#");
    expect(formatSerial(15420)).toContain("১৫");
    expect(formatPreviewSerial(1)).toBe("প্রিভিউ-০০০১");
  });

  it("formats ISO dates in Bangla and tolerates invalid input", () => {
    expect(formatDateBn("2026-12-20")).toContain("২০২৬");
    expect(formatDateBn("")).toBe("");
    expect(formatDateBn("not-a-date")).toBe("not-a-date");
  });
});
