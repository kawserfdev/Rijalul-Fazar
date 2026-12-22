import { z } from "zod";
import {
  checkWriteRateLimit,
  extractClientIp,
  getFeatureMode,
  isPublicWriteBlocked,
  jsonError,
  jsonOk,
  MESSAGES,
  readJsonBody,
} from "@/lib/feature-api.server";
import { insertModerationRow } from "@/lib/moderation.server";

const schema = z.object({
  category: z.enum(["unsafe_practice", "privacy_concern", "organizer_conduct", "other"]),
  mosqueName: z.string().trim().max(160).nullable().optional(),
  details: z.string().trim().min(10).max(1500),
  reporterContact: z.string().trim().max(160).nullable().optional(),
});

/**
 * Safety escalation for admin moderation. Lands as pending; nothing is
 * published. Reporters are told not to include any child's name,
 * photo, phone or address — there are no fields for them.
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, MESSAGES.invalid);
  const rate = await checkWriteRateLimit(
    "safety-escalation",
    extractClientIp(request) ?? "unknown"
  );
  if (!rate.allowed) return jsonError(429, MESSAGES.rateLimited, rate.retryAfterSeconds);
  const mode = getFeatureMode();
  if (isPublicWriteBlocked(mode)) return jsonError(503, MESSAGES.productionBlocked);
  if (mode === "demo") return jsonOk({ mode, status: "pending_moderation" }, 201);
  const ok = await insertModerationRow("safety_escalations", {
    category: parsed.data.category,
    mosque_name: parsed.data.mosqueName ?? null,
    details: parsed.data.details,
    reporter_contact: parsed.data.reporterContact ?? null,
  });
  if (!ok) {
    return jsonError(503, "এই মুহূর্তে জানানো যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।");
  }
  return jsonOk({ mode, status: "pending_moderation" }, 201);
}
