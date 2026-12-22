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
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
  field: z.enum(["name", "area", "jamaat_time", "other"]),
  suggestion: z.string().trim().min(2).max(500),
});

/** Suggest a mosque info correction; pending moderation, never auto-applied. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, MESSAGES.invalid);
  const rate = await checkWriteRateLimit(
    "mosque-suggest-edit",
    extractClientIp(request) ?? "unknown"
  );
  if (!rate.allowed) return jsonError(429, MESSAGES.rateLimited, rate.retryAfterSeconds);
  const mode = getFeatureMode();
  if (isPublicWriteBlocked(mode)) return jsonError(503, MESSAGES.productionBlocked);
  if (mode === "demo") return jsonOk({ mode, status: "pending_moderation" }, 201);
  const ok = await insertModerationRow("mosque_edit_suggestions", {
    mosque_slug: parsed.data.slug,
    field: parsed.data.field,
    suggestion: parsed.data.suggestion,
  });
  if (!ok) {
    return jsonError(503, "এই মুহূর্তে পাঠানো যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।");
  }
  return jsonOk({ mode, status: "pending_moderation" }, 201);
}
