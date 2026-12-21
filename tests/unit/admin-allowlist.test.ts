// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isAdminEmail, parseAdminEmails } from "@/lib/admin/allowlist";
import { nextModerationStatus, shapeWallModeration } from "@/lib/admin/shaping";

describe("admin allowlist", () => {
  it("fails closed when unset or blank", () => {
    expect(isAdminEmail("a@example.com", undefined)).toBe(false);
    expect(isAdminEmail("a@example.com", "")).toBe(false);
    expect(parseAdminEmails(undefined)).toEqual([]);
  });

  it("matches case-insensitively and trims", () => {
    const raw = " Admin@Example.com , second@example.com ";
    expect(isAdminEmail("admin@example.com", raw)).toBe(true);
    expect(isAdminEmail("SECOND@example.com", raw)).toBe(true);
    expect(isAdminEmail("other@example.com", raw)).toBe(false);
    expect(isAdminEmail(null, raw)).toBe(false);
  });
});

describe("wall moderation shaping", () => {
  it("never returns individual child rows", () => {
    const rows = shapeWallModeration([
      {
        id: "1",
        serial_number: 1,
        display_label: null,
        participant_group: "child_with_guardian",
        district_code: "dhaka",
        moderation_status: "visible",
        created_at: "2026-12-21",
      },
      {
        id: "2",
        serial_number: 2,
        display_label: "ফজরের পথিক",
        participant_group: "adult",
        district_code: "dhaka",
        moderation_status: "visible",
        created_at: "2026-12-21",
      },
    ]);
    expect(rows.map((row) => row.id)).toEqual(["2"]);
  });

  it("toggles visible/hidden", () => {
    expect(nextModerationStatus("visible")).toBe("hidden");
    expect(nextModerationStatus("hidden")).toBe("visible");
  });
});
