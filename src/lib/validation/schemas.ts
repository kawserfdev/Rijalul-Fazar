import { z } from "zod";
import {
  isPresetAllowedForGroup,
  resolveSafePledgeLabel,
  SAFE_PLEDGE_LABEL_PRESET_KEYS,
} from "@/lib/validation/labels";
import type {
  ParticipantGroup,
  SubmitPublicPledgeArgs,
  SubmitSelfReportedCheckinArgs,
} from "@/types/database";

const DISTRICT_CODE_REGEX = /^[a-z0-9_-]{2,40}$/;
const UPAZILA_CODE_REGEX = /^[a-z0-9_-]{2,60}$/;
const CLIENT_TOKEN_REGEX = /^[A-Za-z0-9_-]{16,128}$/;

export const PARTICIPANT_GROUPS = [
  "child_with_guardian",
  "teen",
  "youth",
  "adult",
  "guardian",
] as const satisfies readonly ParticipantGroup[];

/**
 * Validates Bangladesh district code slug format.
 * NOTE: Format validation does NOT prove a code exists in the official
 * Bangladesh geographic registry (authoritative lookup is deferred to Milestone 2).
 */
export const districtCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(DISTRICT_CODE_REGEX, "Invalid district code format.");

/**
 * Validates Bangladesh upazila code slug format.
 * NOTE: Format validation does NOT prove a code exists in the official
 * Bangladesh geographic registry (authoritative lookup is deferred to Milestone 2).
 */
export const upazilaCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(UPAZILA_CODE_REGEX, "Invalid upazila code format.");

/**
 * Strictly validates an anonymous client token without silently trimming whitespace.
 */
export const clientTokenSchema = z
  .string()
  .refine((value) => value === value.trim(), "Client token must not have surrounding whitespace.")
  .regex(CLIENT_TOKEN_REGEX, "Invalid client token format.");

export const participantGroupSchema = z.enum(PARTICIPANT_GROUPS);

/**
 * Optional Cloudflare Turnstile token. Optional at the schema layer so
 * submissions keep working while bot protection is not configured; the
 * API routes enforce it server-side only when both Turnstile keys are set.
 */
export const turnstileTokenSchema = z
  .string()
  .trim()
  .min(1)
  .max(4096)
  .nullable()
  .optional()
  .default(null);
export const pledgeLabelPresetSchema = z.enum(SAFE_PLEDGE_LABEL_PRESET_KEYS);

const optionalUuidSchema = z.uuid().nullable().optional();

/**
 * Strict validation schema for future public 40-day pledge submissions.
 * - Rejects unknown/unexpected fields via `.strict()`.
 * - Defaults `isPublicWallVisible` to `false` (explicit opt-in required).
 * - Excludes `child_with_guardian` from public-wall visibility and custom/preset labels.
 */
export const publicPledgeInputSchema = z
  .object({
    participantGroup: participantGroupSchema,
    guardianConfirmed: z.boolean(),
    displayLabelPreset: pledgeLabelPresetSchema.nullable().optional().default(null),
    districtCode: districtCodeSchema,
    upazilaCode: upazilaCodeSchema.nullable().optional().default(null),
    mosqueId: optionalUuidSchema.default(null),
    isPublicWallVisible: z.boolean().optional().default(false),
    clientToken: clientTokenSchema,
    turnstileToken: turnstileTokenSchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.participantGroup === "child_with_guardian") {
      if (!data.guardianConfirmed) {
        ctx.addIssue({
          code: "custom",
          path: ["guardianConfirmed"],
          message: "Guardian confirmation is required for child participation.",
        });
      }

      if (data.displayLabelPreset !== null) {
        ctx.addIssue({
          code: "custom",
          path: ["displayLabelPreset"],
          message: "Child pledges cannot include a public display label.",
        });
      }

      if (data.isPublicWallVisible) {
        ctx.addIssue({
          code: "custom",
          path: ["isPublicWallVisible"],
          message: "Child pledges cannot be shown individually on the public wall.",
        });
      }
      return;
    }

    if (
      data.displayLabelPreset !== null &&
      !isPresetAllowedForGroup(data.participantGroup, data.displayLabelPreset)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["displayLabelPreset"],
        message: "Selected display label preset is not allowed for this participant group.",
      });
    }
  });

export type PublicPledgeInput = z.infer<typeof publicPledgeInputSchema>;

/**
 * Strict validation schema for future self-reported Fajr check-in submissions.
 * - Rejects unknown/unexpected fields (including any spoofed `verificationType`).
 * - Requires a valid non-empty `upazilaCode` matching `SubmitSelfReportedCheckinArgs`.
 */
export const selfReportedCheckinInputSchema = z
  .object({
    districtCode: districtCodeSchema,
    upazilaCode: upazilaCodeSchema,
    mosqueId: optionalUuidSchema.default(null),
    pledgeId: optionalUuidSchema.default(null),
    clientToken: clientTokenSchema,
    turnstileToken: turnstileTokenSchema,
    // Arrival channel only. "qr" never means verified attendance; the
    // check-in stays self-reported either way.
    source: z.enum(["web", "qr"]).optional().default("web"),
  })
  .strict();

export type SelfReportedCheckinInput = z.infer<typeof selfReportedCheckinInputSchema>;

/**
 * Maps validated public pledge input + server-computed HMAC dedupe hash
 * to the exact `SubmitPublicPledgeArgs` RPC contract.
 */
export function toSubmitPublicPledgeArgs(
  input: PublicPledgeInput,
  dedupeHash: string
): SubmitPublicPledgeArgs {
  const isChild = input.participantGroup === "child_with_guardian";
  const isPublicWallVisible = isChild ? false : input.isPublicWallVisible;

  return {
    p_display_label: resolveSafePledgeLabel(
      input.participantGroup,
      input.displayLabelPreset,
      isPublicWallVisible
    ),
    p_participant_group: input.participantGroup,
    p_guardian_confirmed: input.guardianConfirmed,
    p_district_code: input.districtCode,
    p_upazila_code: input.upazilaCode ?? null,
    p_mosque_id: input.mosqueId ?? null,
    p_dedupe_hash: dedupeHash,
    p_is_public_wall_visible: isPublicWallVisible,
  };
}

/**
 * Maps validated self-reported check-in input + server-computed HMAC dedupe hash
 * to the exact `SubmitSelfReportedCheckinArgs` RPC contract.
 */
export function toSubmitSelfReportedCheckinArgs(
  input: SelfReportedCheckinInput,
  dedupeHash: string
): SubmitSelfReportedCheckinArgs {
  return {
    p_district_code: input.districtCode,
    p_upazila_code: input.upazilaCode,
    p_mosque_id: input.mosqueId ?? null,
    p_pledge_id: input.pledgeId ?? null,
    p_dedupe_hash: dedupeHash,
  };
}
