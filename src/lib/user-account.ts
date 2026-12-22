import type { ParticipantGroup } from "@/types/database";

/**
 * User account phase 2 shaping (pure, testable).
 * Child safety: a child account pledge carries ONLY group + start date.
 * Serial/label/district are stripped here whatever the caller passes.
 */

export interface AccountPledge {
  participantGroup: ParticipantGroup;
  startDate: string;
  /** Non-child only; always null for child_with_guardian. */
  serialLabel: string | null;
  label: string | null;
  districtCode: string | null;
}

export interface AccountDashboard {
  email: string;
  available: boolean;
  pledge: AccountPledge | null;
  /** Self-reported check-in dates (YYYY-MM-DD), newest first. */
  checkinDates: string[];
}

const GROUPS: readonly ParticipantGroup[] = [
  "child_with_guardian",
  "teen",
  "youth",
  "adult",
  "guardian",
];

export function isParticipantGroup(value: unknown): value is ParticipantGroup {
  return typeof value === "string" && GROUPS.includes(value as ParticipantGroup);
}

/** Parse a serial number from a device serial label like "রিজালুল ফজর #১২" or "#12". */
export function parseSerialNumber(serialLabel: string | null): number | null {
  if (!serialLabel) return null;
  const ascii = serialLabel.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
  const match = ascii.match(/#?\s*(\d{1,12})\s*$/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function shapeAccountPledge(row: {
  participant_group: string;
  start_date: string;
  serial_number?: number | null;
  display_label?: string | null;
  district_code?: string | null;
}): AccountPledge | null {
  if (!isParticipantGroup(row.participant_group)) return null;
  if (row.participant_group === "child_with_guardian") {
    return {
      participantGroup: row.participant_group,
      startDate: row.start_date,
      serialLabel: null,
      label: null,
      districtCode: null,
    };
  }
  return {
    participantGroup: row.participant_group,
    startDate: row.start_date,
    serialLabel: row.serial_number ? `রিজালুল ফজর #${row.serial_number}` : null,
    label: row.display_label ?? null,
    districtCode: row.district_code ?? null,
  };
}

export function sanitizeLinkInput(input: {
  participantGroup: string;
  startDate: string;
  serialLabel: string | null;
  districtCode: string | null;
}): {
  participantGroup: ParticipantGroup;
  startDate: string;
  serialNumber: number | null;
  districtCode: string | null;
} | null {
  if (!isParticipantGroup(input.participantGroup)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) return null;
  if (input.participantGroup === "child_with_guardian") {
    // Child: serial/district dropped, never sent to linkage.
    return {
      participantGroup: input.participantGroup,
      startDate: input.startDate,
      serialNumber: null,
      districtCode: null,
    };
  }
  return {
    participantGroup: input.participantGroup,
    startDate: input.startDate,
    serialNumber: parseSerialNumber(input.serialLabel),
    districtCode:
      input.districtCode && /^[a-z0-9_-]{2,60}$/.test(input.districtCode)
        ? input.districtCode
        : null,
  };
}
