import { getFeatureMode, jsonError, jsonOk, MESSAGES } from "@/lib/feature-api.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SAFE_PLEDGE_LABEL_PRESETS } from "@/lib/validation/labels";

/**
 * Public Pledge Wall — read-only.
 * Source is the public_pledge_wall view, which already excludes children,
 * non-opt-in pledges, moderated/removed rows. As defense-in-depth this
 * route re-checks participant group and only returns preset labels.
 * In demo mode the wall is honestly empty — no pledges are invented.
 */
export async function GET() {
  const mode = getFeatureMode();
  if (mode === "demo") {
    return jsonOk({ mode, entries: [] });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("public_pledge_wall")
      .select("serial_number, public_label, participant_group, district_code, start_date")
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) {
      return jsonError(500, MESSAGES.internal);
    }
    const entries = (data ?? [])
      .filter((row) => row.participant_group !== "child_with_guardian")
      .map((row) => ({
        serialNumber: row.serial_number,
        label: Object.values(SAFE_PLEDGE_LABEL_PRESETS).includes(row.public_label as never)
          ? row.public_label
          : "ফজরের পথিক",
        districtCode: row.district_code,
        startDate: row.start_date,
        participantGroup: row.participant_group,
      }));
    return jsonOk({ mode, entries });
  } catch {
    return jsonError(500, MESSAGES.internal);
  }
}
