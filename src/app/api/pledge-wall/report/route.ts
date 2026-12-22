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
  serialNumber: z.number().int().positive().max(10_000_000),
  reason: z.enum(["wrong_info", "inappropriate", "privacy", "other"]),
  note: z.string().trim().max(500).nullable().optional(),
});

/** Report a wall entry for admin moderation. Never auto-removes anything. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await readJsonBody(request));
  if (!parsed.success) return jsonError(400, MESSAGES.invalid);
  const rate = await checkWriteRateLimit("wall-report", extractClientIp(request) ?? "unknown");
  if (!rate.allowed) return jsonError(429, MESSAGES.rateLimited, rate.retryAfterSeconds);
  const mode = getFeatureMode();
  if (isPublicWriteBlocked(mode)) return jsonError(503, MESSAGES.productionBlocked);
  if (mode === "demo") return jsonOk({ mode, status: "pending_moderation" }, 201);
  const ok = await insertModerationRow("content_reports", {
    serial_number: parsed.data.serialNumber,
    reason: parsed.data.reason,
    note: parsed.data.note ?? null,
  });
  if (!ok) {
    return jsonError(503, "এই মুহূর্তে জানানো যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।");
  }
  return jsonOk({ mode, status: "pending_moderation" }, 201);
}
