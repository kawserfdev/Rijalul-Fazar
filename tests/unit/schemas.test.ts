// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  publicPledgeInputSchema,
  selfReportedCheckinInputSchema,
  toSubmitPublicPledgeArgs,
  toSubmitSelfReportedCheckinArgs,
} from "@/lib/validation/schemas";

const VALID_TOKEN = "anon-client-token-0123456789abcdef";
const VALID_HASH = "a".repeat(64);
const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("Zod validation schemas and RPC mappers (src/lib/validation/schemas.ts)", () => {
  describe("publicPledgeInputSchema", () => {
    it("defaults isPublicWallVisible to false and accepts omitted or null upazilaCode", () => {
      const parsed = publicPledgeInputSchema.parse({
        participantGroup: "adult",
        guardianConfirmed: false,
        districtCode: "Dhaka",
        clientToken: VALID_TOKEN,
      });

      expect(parsed.isPublicWallVisible).toBe(false);
      expect(parsed.districtCode).toBe("dhaka");
      expect(parsed.upazilaCode).toBeNull();
      expect(parsed.displayLabelPreset).toBeNull();

      const args = toSubmitPublicPledgeArgs(parsed, VALID_HASH);
      expect(args).toEqual({
        p_display_label: null,
        p_participant_group: "adult",
        p_guardian_confirmed: false,
        p_district_code: "dhaka",
        p_upazila_code: null,
        p_mosque_id: null,
        p_dedupe_hash: VALID_HASH,
        p_is_public_wall_visible: false,
      });
    });

    it("maps an opted-in compatible preset to its safe Bangla label", () => {
      const parsed = publicPledgeInputSchema.parse({
        participantGroup: "guardian",
        guardianConfirmed: true,
        displayLabelPreset: "caring_guardian",
        districtCode: "dhaka",
        upazilaCode: "dhanmondi",
        mosqueId: VALID_UUID,
        isPublicWallVisible: true,
        clientToken: VALID_TOKEN,
      });

      const args = toSubmitPublicPledgeArgs(parsed, VALID_HASH);
      expect(args.p_display_label).toBe("সচেতন অভিভাবক");
      expect(args.p_is_public_wall_visible).toBe(true);
      expect(args.p_upazila_code).toBe("dhanmondi");
      expect(args.p_mosque_id).toBe(VALID_UUID);
    });

    it("enforces child_with_guardian rules: guardianConfirmed=true, no preset, never publicly visible", () => {
      expect(() =>
        publicPledgeInputSchema.parse({
          participantGroup: "child_with_guardian",
          guardianConfirmed: false,
          districtCode: "dhaka",
          clientToken: VALID_TOKEN,
        })
      ).toThrow(/Guardian confirmation/);

      expect(() =>
        publicPledgeInputSchema.parse({
          participantGroup: "child_with_guardian",
          guardianConfirmed: true,
          displayLabelPreset: "fajr_traveler",
          districtCode: "dhaka",
          clientToken: VALID_TOKEN,
        })
      ).toThrow(/cannot include a public display label/);

      expect(() =>
        publicPledgeInputSchema.parse({
          participantGroup: "child_with_guardian",
          guardianConfirmed: true,
          districtCode: "dhaka",
          isPublicWallVisible: true,
          clientToken: VALID_TOKEN,
        })
      ).toThrow(/cannot be shown individually on the public wall/);

      const validChild = publicPledgeInputSchema.parse({
        participantGroup: "child_with_guardian",
        guardianConfirmed: true,
        districtCode: "chattogram",
        upazilaCode: null,
        clientToken: VALID_TOKEN,
      });

      const args = toSubmitPublicPledgeArgs(validChild, VALID_HASH);
      expect(args.p_display_label).toBeNull();
      expect(args.p_is_public_wall_visible).toBe(false);
    });

    it("rejects incompatible preset/group combinations and unexpected fields", () => {
      expect(() =>
        publicPledgeInputSchema.parse({
          participantGroup: "adult",
          guardianConfirmed: false,
          displayLabelPreset: "teen_worshipper",
          isPublicWallVisible: true,
          districtCode: "dhaka",
          clientToken: VALID_TOKEN,
        })
      ).toThrow(/not allowed for this participant group/);

      expect(() =>
        publicPledgeInputSchema.parse({
          participantGroup: "adult",
          guardianConfirmed: false,
          districtCode: "dhaka",
          clientToken: VALID_TOKEN,
          phone: "01712345678",
        })
      ).toThrow();
    });
  });

  describe("selfReportedCheckinInputSchema", () => {
    it("requires a valid non-empty upazilaCode and maps cleanly to RPC args", () => {
      const parsed = selfReportedCheckinInputSchema.parse({
        districtCode: "Sylhet",
        upazilaCode: "Sylhet_Sadar",
        mosqueId: VALID_UUID,
        pledgeId: null,
        clientToken: VALID_TOKEN,
      });

      const args = toSubmitSelfReportedCheckinArgs(parsed, VALID_HASH);
      expect(args).toEqual({
        p_district_code: "sylhet",
        p_upazila_code: "sylhet_sadar",
        p_mosque_id: VALID_UUID,
        p_pledge_id: null,
        p_dedupe_hash: VALID_HASH,
      });
    });

    it("rejects missing, null, or empty upazilaCode instead of normalizing to empty string", () => {
      expect(() =>
        selfReportedCheckinInputSchema.parse({
          districtCode: "dhaka",
          clientToken: VALID_TOKEN,
        })
      ).toThrow();

      expect(() =>
        selfReportedCheckinInputSchema.parse({
          districtCode: "dhaka",
          upazilaCode: null,
          clientToken: VALID_TOKEN,
        })
      ).toThrow();

      expect(() =>
        selfReportedCheckinInputSchema.parse({
          districtCode: "dhaka",
          upazilaCode: "",
          clientToken: VALID_TOKEN,
        })
      ).toThrow();
    });

    it("rejects spoofed verificationType and malformed district codes", () => {
      expect(() =>
        selfReportedCheckinInputSchema.parse({
          districtCode: "dhaka",
          upazilaCode: "dhanmondi",
          clientToken: VALID_TOKEN,
          verificationType: "verified_mosque",
        })
      ).toThrow();

      expect(() =>
        selfReportedCheckinInputSchema.parse({
          districtCode: "dhaka; DROP TABLE pledges;",
          upazilaCode: "dhanmondi",
          clientToken: VALID_TOKEN,
        })
      ).toThrow(/district code/i);
    });
  });
});
