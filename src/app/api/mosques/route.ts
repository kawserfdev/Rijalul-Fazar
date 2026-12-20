import { demoSubmitMosque } from "@/lib/demo-store";
import {
  checkWriteRateLimit,
  getFeatureMode,
  jsonError,
  jsonOk,
  MESSAGES,
  readJsonBody,
} from "@/lib/feature-api.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
      .select("id, name_bn, district_code, upazila_code, area_label_bn")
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
 * There is intentionally no public mosque-write RPC yet, so submissions are
 * held in the labelled in-memory pending queue until a moderation backend
 * exists; organizer contact is never returned publicly.
 */
export async function POST(request: Request) {
  const body = await readJsonBody(request);
  const parsed = mosqueSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, MESSAGES.invalid);
  }

  const rate = await checkWriteRateLimit("mosque-submission", parsed.data.organizerContact);
  if (!rate.allowed) {
    return jsonError(429, MESSAGES.rateLimited, rate.retryAfterSeconds);
  }

  demoSubmitMosque(parsed.data);
  return jsonOk(
    {
      mode: getFeatureMode(),
      status: "pending_moderation",
      messageBn: "ধন্যবাদ। তথ্য যাচাইয়ের জন্য জমা হয়েছে। যাচাই সম্পন্ন হলেই মসজিদটি তালিকায় দেখা যাবে।",
    },
    201
  );
}
