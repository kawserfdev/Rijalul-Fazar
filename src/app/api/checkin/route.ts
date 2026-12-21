import { demoDistrictTotals, demoRecordCheckin } from "@/lib/demo-store";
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
import { recordQrCheckin } from "@/lib/phase3.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { callSubmitSelfReportedCheckin } from "@/lib/supabase/rpc-writer";
import {
  selfReportedCheckinInputSchema,
  toSubmitSelfReportedCheckinArgs,
} from "@/lib/validation/schemas";

/**
 * Aggregate self-reported totals for today (Asia/Dhaka). These are
 * self-reported check-ins, never verified mosque attendance. Small counts
 * may be suppressed to null by the public stats view (privacy threshold).
 */
export async function GET() {
  const mode = getFeatureMode();
  const prayerDate = getDhakaDateString();

  if (mode === "demo") {
    return jsonOk({
      mode,
      prayerDate,
      totals: demoDistrictTotals(prayerDate).map((entry) => ({
        districtCode: entry.districtCode,
        selfReportedCount: entry.total,
        suppressed: false,
      })),
    });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("public_district_daily_stats")
      .select("district_code, self_reported_display_count, self_reported_suppressed")
      .eq("prayer_date", prayerDate);
    if (error) {
      return jsonError(500, MESSAGES.internal);
    }
    const byDistrict = new Map<string, { total: number; suppressed: boolean }>();
    for (const row of data ?? []) {
      const current = byDistrict.get(row.district_code) ?? { total: 0, suppressed: false };
      current.total += row.self_reported_display_count ?? 0;
      current.suppressed = current.suppressed || row.self_reported_suppressed;
      byDistrict.set(row.district_code, current);
    }
    return jsonOk({
      mode,
      prayerDate,
      totals: [...byDistrict.entries()]
        .map(([districtCode, value]) => ({
          districtCode,
          selfReportedCount: value.total,
          suppressed: value.suppressed,
        }))
        .sort((a, b) => b.selfReportedCount - a.selfReportedCount),
    });
  } catch {
    return jsonError(500, MESSAGES.internal);
  }
}

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  const parsed = selfReportedCheckinInputSchema.safeParse(body);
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

  const rate = await checkWriteRateLimit("checkin", input.clientToken);
  if (!rate.allowed) {
    return jsonError(429, MESSAGES.rateLimited, rate.retryAfterSeconds);
  }

  const mode = getFeatureMode();
  if (isPublicWriteBlocked(mode)) {
    return jsonError(503, MESSAGES.productionBlocked);
  }

  if (mode === "demo") {
    const recorded = demoRecordCheckin(input.clientToken, getDhakaDateString(), input.districtCode);
    return jsonOk({
      mode,
      prayerDate: getDhakaDateString(),
      districtCode: input.districtCode,
      verificationType: "self_reported",
      alreadyCheckedIn: !recorded,
    });
  }

  const distributed = await checkDistributedWriteRateLimit("checkin", input.clientToken, request);
  if (distributed.unavailable) {
    return jsonError(503, MESSAGES.rateLimitUnavailable);
  }
  if (!distributed.allowed) {
    return jsonError(429, MESSAGES.rateLimited, distributed.retryAfterSeconds);
  }

  try {
    const dedupeHash = computeDailyDedupeHash({
      scope: "checkin",
      clientToken: input.clientToken,
    });
    const { data, error } = await callSubmitSelfReportedCheckin(
      toSubmitSelfReportedCheckinArgs(input, dedupeHash)
    );
    if (error || !data) {
      const safe = mapRpcErrorToSafeError(error);
      if (safe.code === "DUPLICATE_SUBMISSION") {
        return jsonOk({
          mode,
          prayerDate: getDhakaDateString(),
          districtCode: input.districtCode,
          verificationType: "self_reported",
          alreadyCheckedIn: true,
        });
      }
      return jsonError(safe.httpStatus, safe.messageBn);
    }
    // Aggregate-only QR counter; still self-reported, never verified.
    if (input.source === "qr" && input.mosqueId) {
      await recordQrCheckin(input.mosqueId);
    }
    return jsonOk({
      mode,
      prayerDate: data.prayer_date,
      districtCode: data.district_code,
      verificationType: data.verification_type,
      alreadyCheckedIn: false,
    });
  } catch {
    return jsonError(500, MESSAGES.internal);
  }
}
