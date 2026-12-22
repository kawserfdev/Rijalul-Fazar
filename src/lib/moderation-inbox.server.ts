import "server-only";
import { createAdminClient } from "@/lib/admin/data.server";
import {
  MODERATION_TABLES,
  shapeModerationItem,
  type ModerationDecision,
  type ModerationItem,
  type ModerationTable,
} from "@/lib/moderation-inbox";

/**
 * Pending moderation inbox for Super Admin. Graceful degrade: if the
 * migrations are not applied yet, returns null (honest unavailable).
 */
export async function fetchModerationInbox(): Promise<ModerationItem[] | null> {
  try {
    const client = createAdminClient();
    const items: ModerationItem[] = [];
    for (const table of MODERATION_TABLES) {
      const { data, error } = await client
        .from(table)
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) return null;
      for (const row of data ?? []) {
        items.push(shapeModerationItem(table, row as Record<string, unknown>));
      }
    }
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return null;
  }
}

export async function decideModerationItem(
  table: ModerationTable,
  id: string,
  decision: ModerationDecision
): Promise<boolean> {
  try {
    const { error } = await createAdminClient()
      .from(table)
      .update({ status: decision })
      .eq("id", id)
      .eq("status", "pending");
    return !error;
  } catch {
    return false;
  }
}
