import { demoSubmitMosque } from "@/lib/demo-store";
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
import { mapRpcErrorToSafeError } from "@/lib/security/errors";
import { verifyTurnstileToken } from "@/lib/security/turnstile.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { callSubmitMosqueSubmission } from "@/lib/supabase/rpc-writer";
import { mosqueSubmissionSchema } from "@/lib/validation/mosque";

/**
 * Verified mosque list only. In demo mode the list is honestly empty —
 * no mosque data is invented.
 */
export async function GET() {
  const mode = getFeatureMode();
  if (mode === "demo") {
    return jsonOk({ mode, mosques: [] });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("public_mosques")
      .select("id, slug, name_bn, district_code, upazila_code, area_label_bn")
      .eq("verification_status", "verified")
      .order("name_bn", { ascending: true })
      .limit(200);
    if (error) {
      return jsonError(500, MESSAGES.internal);
    }
    return jsonOk({
      mode,
      mosques: (data ?? []).map((row) => ({
        id: row.id,
        slug: row.slug,
        nameBn: row.name_bn,
        districtCode: row.district_code,
        upazilaCode: row.upazila_code,
        areaLabelBn: row.area_label_bn,
      })),
    });
  } catch {
    return jsonError(500, MESSAGES.internal);
  }
}

/**
 * Submission goes to pending moderation and is never published automatically.
 * In Supabase mode the submit_mosque_submission RPC stores the mosque as
 * pending + inactive (invisible in the public view) and keeps the organizer
 * contact in the private schema only; it is never returned publicly.
 * In demo mode submissions wait in the labelled in-memory pending queue.
 */
export async function POST(request: Request) {
  const body = await readJsonBody(request);
  const parsed = mosqueSubmissionSchema.safeParse(body);
  if (!parsed.success) {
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

  const rate = await checkWriteRateLimit("mosque-submission", input.organizerContact);
  if (!rate.allowed) {
    return jsonError(429, MESSAGES.rateLimited, rate.retryAfterSeconds);
  }

  const mode = getFeatureMode();
  if (isPublicWriteBlocked(mode)) {
    return jsonError(503, MESSAGES.productionBlocked);
  }

  if (mode === "demo") {
    demoSubmitMosque(input);
    return jsonOk(
      {
        mode,
        status: "pending_moderation",
        alreadySubmitted: false,
        messageBn:
          "ধন্যবাদ। তথ্য যাচাইয়ের জন্য জমা হয়েছে। যাচাই সম্পন্ন হলেই মসজিদটি তালিকায় দেখা যাবে।",
      },
      201
    );
  }

  const distributed = await checkDistributedWriteRateLimit(
    "mosque_submission",
    input.organizerContact,
    request
  );
  if (distributed.unavailable) {
    return jsonError(503, MESSAGES.rateLimitUnavailable);
  }
  if (!distributed.allowed) {
    return jsonError(429, MESSAGES.rateLimited, distributed.retryAfterSeconds);
  }

  try {
    const { data, error } = await callSubmitMosqueSubmission({
      p_name_bn: input.nameBn,
      p_district_code: input.districtCode,
      p_upazila_code: input.upazilaCode,
      p_area_label_bn: input.areaLabelBn ?? null,
      p_organizer_contact: input.organizerContact,
    });
    if (error || !data) {
      const safe = mapRpcErrorToSafeError(error);
      return jsonError(safe.httpStatus, safe.messageBn);
    }
    return jsonOk(
      {
        mode,
        status: data.submission_status,
        alreadySubmitted: data.already_submitted,
        messageBn: data.already_submitted
          ? "এই মসজিদের তথ্য ইতিমধ্যেই যাচাইয়ের অপেক্ষায় আছে। ধন্যবাদ।"
          : "ধন্যবাদ। তথ্য যাচাইয়ের জন্য জমা হয়েছে। যাচাই সম্পন্ন হলেই মসজিদটি তালিকায় দেখা যাবে।",
      },
      data.already_submitted ? 200 : 201
    );
  } catch {
    return jsonError(500, MESSAGES.internal);
  }
}
