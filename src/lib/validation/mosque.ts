import { z } from "zod";
import { isDistrictCode } from "@/lib/districts";
import {
  districtCodeSchema,
  turnstileTokenSchema,
  upazilaCodeSchema,
} from "@/lib/validation/schemas";

/**
 * Mosque submission for moderation. Submissions are never published
 * automatically: a moderator must verify before a mosque appears in the
 * public list. Organizer contact is private moderation data and must never
 * be displayed publicly or returned by public APIs.
 */
export const mosqueSubmissionSchema = z
  .object({
    nameBn: z.string().trim().min(3).max(120),
    districtCode: districtCodeSchema.refine(isDistrictCode, "Unknown district code."),
    upazilaCode: upazilaCodeSchema,
    areaLabelBn: z.string().trim().max(120).nullable().optional().default(null),
    organizerContact: z.string().trim().min(5).max(120),
    turnstileToken: turnstileTokenSchema,
  })
  .strict();

export type MosqueSubmissionInput = z.infer<typeof mosqueSubmissionSchema>;
