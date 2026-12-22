import "server-only";
import { createAdminClient } from "@/lib/admin/data.server";

/**
 * Moderation inbox writes (wall reports, mosque edit suggestions).
 * Rows land as pending for Super Admin review; nothing is published
 * automatically. If the migration is not applied yet the insert fails
 * and callers return an honest unavailable message (graceful degrade).
 */
export async function insertModerationRow(
  table: "content_reports" | "mosque_edit_suggestions" | "safety_escalations",
  row: Record<string, unknown>
): Promise<boolean> {
  try {
    const { error } = await createAdminClient().from(table).insert(row);
    return !error;
  } catch {
    return false;
  }
}
