import { z } from "zod";
import {
  checkWriteRateLimit,
  getFeatureMode,
  jsonError,
  jsonOk,
  MESSAGES,
  readJsonBody,
} from "@/lib/feature-api.server";
import { recordWakeUpInviteGenerated } from "@/lib/phase3.server";
import { clientTokenSchema } from "@/lib/validation/schemas";

const wakeUpCountSchema = z.object({ clientToken: clientTokenSchema }).strict();

/**
 * Anonymous aggregate counter for generated Wake-Up invites.
 * Stores no identity, contact, or invite content — only that an
 * invite was generated. Rate-limited per client token.
 */
export async function POST(request: Request) {
  const body = await readJsonBody(request);
  const parsed = wakeUpCountSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, MESSAGES.invalid);
  }
  const rate = await checkWriteRateLimit("wake-up-invite", parsed.data.clientToken);
  if (!rate.allowed) {
    return jsonError(429, MESSAGES.rateLimited, rate.retryAfterSeconds);
  }
  await recordWakeUpInviteGenerated();
  return jsonOk({ mode: getFeatureMode(), counted: true });
}
