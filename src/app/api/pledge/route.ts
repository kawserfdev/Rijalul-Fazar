import { demoNextPledgeSerial } from "@/lib/demo-store";
import { formatPreviewSerial, formatSerial } from "@/lib/date";
import { isDistrictCode } from "@/lib/districts";
import {
  checkDistributedWriteRateLimit,
  checkWriteRateLimit,
  extractClientIp,
  getFeatureMode,
  isPublicWriteBlocked,
  jsonError,
  jsonOk,
  MESSAGES,
  readJsonBody,
} from "@/lib/feature-api.server";
import { computeDailyDedupeHash, getDhakaDateString } from "@/lib/security/dedupe";
import { mapRpcErrorToSafeError } from "@/lib/security/errors";
import { verifyTurnstileToken } from "@/lib/security/turnstile.server";
import { callSubmitPublicPledge } from "@/lib/supabase/rpc-writer";
import { buildPledgeResponse } from "@/lib/pledge-response";
import { publicPledgeInputSchema, toSubmitPublicPledgeArgs } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  const parsed = publicPledgeInputSchema.safeParse(body);
  if (!parsed.success || !isDistrictCode(parsed.data.districtCode)) {
    return jsonError(400, MESSAGES.invalid);
  }
  const input = parsed.data;

  // Bot protection first (no-op until both Turnstile keys are set);
  // fails closed so unverified writes never reach rate limit / RPC.
  const turnstile = await verifyTurnstileToken(input.turnstileToken, {
    remoteIp: extractClientIp(request),
  });
  if (!turnstile.ok) {
    return jsonError(403, MESSAGES.turnstileFailed);
  }

  const rate = await checkWriteRateLimit("pledge", input.clientToken);
  if (!rate.allowed) {
    return jsonError(429, MESSAGES.rateLimited, rate.retryAfterSeconds);
  }

  const mode = getFeatureMode();
  if (isPublicWriteBlocked(mode)) {
    return jsonError(503, MESSAGES.productionBlocked);
  }

  if (mode === "demo") {
    const counter = demoNextPledgeSerial(input.clientToken, getDhakaDateString());
    if (counter === null) {
      return jsonError(409, MESSAGES.duplicate);
    }
    return jsonOk(
      buildPledgeResponse({
        mode,
        participantGroup: input.participantGroup,
        serialLabel: formatPreviewSerial(counter),
        isPreviewSerial: true,
        startDate: getDhakaDateString(),
      })
    );
  }

  const distributed = await checkDistributedWriteRateLimit("pledge", input.clientToken, request);
  if (distributed.unavailable) {
    return jsonError(503, MESSAGES.rateLimitUnavailable);
  }
  if (!distributed.allowed) {
    return jsonError(429, MESSAGES.rateLimited, distributed.retryAfterSeconds);
  }

  try {
    const dedupeHash = computeDailyDedupeHash({
      scope: "pledge",
      clientToken: input.clientToken,
    });
    const { data, error } = await callSubmitPublicPledge(
      toSubmitPublicPledgeArgs(input, dedupeHash)
    );
    if (error || !data) {
      const safe = mapRpcErrorToSafeError(error);
      return jsonError(safe.httpStatus, safe.messageBn);
    }
    // Child metadata suppression (serial + start date) lives in
    // buildPledgeResponse so demo and Supabase modes behave identically.
    return jsonOk(
      buildPledgeResponse({
        mode,
        participantGroup: input.participantGroup,
        serialLabel: formatSerial(data.serial_number),
        isPreviewSerial: false,
        startDate: data.start_date,
      })
    );
  } catch {
    return jsonError(500, MESSAGES.internal);
  }
}
