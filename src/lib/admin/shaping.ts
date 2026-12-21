import type { ModerationStatus, ParticipantGroup } from "@/types/database";

export interface WallModerationRow {
  id: string;
  serial_number: number;
  display_label: string | null;
  participant_group: ParticipantGroup;
  district_code: string;
  moderation_status: ModerationStatus;
  created_at: string;
}

/**
 * Child pledges are aggregate-only in admin: individual child rows must
 * never reach the dashboard, even if a query accidentally returns them.
 */
export function shapeWallModeration(rows: WallModerationRow[]): WallModerationRow[] {
  return rows.filter((row) => row.participant_group !== "child_with_guardian");
}

export function nextModerationStatus(current: ModerationStatus): ModerationStatus {
  return current === "visible" ? "hidden" : "visible";
}
