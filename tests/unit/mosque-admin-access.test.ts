// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import {
  canAccessMosque,
  isValidInviteEmail,
  mosqueIdsForEmail,
  normalizeEmail,
} from "@/lib/mosque-admin/access";
import { addMosqueAdmin, updateOwnMosqueInfo } from "@/lib/mosque-admin/data.server";

describe("mosque admin access", () => {
  it("normalizes invite emails", () => {
    expect(normalizeEmail("  Organizer@Example.COM ")).toBe("organizer@example.com");
    expect(normalizeEmail(null)).toBe("");
  });

  it("validates invite emails", () => {
    expect(isValidInviteEmail("organizer@example.com")).toBe(true);
    expect(isValidInviteEmail("not-an-email")).toBe(false);
    expect(isValidInviteEmail("a@b")).toBe(false);
    expect(isValidInviteEmail("")).toBe(false);
  });

  it("only returns own mosques for an invited email", () => {
    const grants = [
      { mosque_id: "m1", email: "organizer@example.com" },
      { mosque_id: "m2", email: "other@example.com" },
      { mosque_id: "m3", email: "Organizer@Example.com" },
    ];
    expect(mosqueIdsForEmail("organizer@example.com", grants)).toEqual(["m1", "m3"]);
    expect(mosqueIdsForEmail("stranger@example.com", grants)).toEqual([]);
    expect(mosqueIdsForEmail(null, grants)).toEqual([]);
  });

  it("enforces own-mosque isolation", () => {
    expect(canAccessMosque("m1", ["m1", "m3"])).toBe(true);
    expect(canAccessMosque("m2", ["m1", "m3"])).toBe(false);
    expect(canAccessMosque("m1", [])).toBe(false);
  });

  it("rejects editing another mosque without touching the database", async () => {
    await expect(updateOwnMosqueInfo("m2", ["m1"], "নতুন নাম", "এলাকা")).resolves.toBe(false);
  });

  it("rejects invalid invite emails without touching the database", async () => {
    await expect(addMosqueAdmin("m1", "not-an-email", "admin@example.com")).resolves.toBe(false);
  });
});
