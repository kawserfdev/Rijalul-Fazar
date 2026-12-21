import type { ParticipantGroup } from "@/types/database";

/**
 * Device-local user dashboard storage (phase 1, no login, no account).
 *
 * Everything here lives only in this browser's localStorage. Nothing is
 * sent to the server and there is no server-side identity: another device
 * cannot see this data. Optional accounts are a later phase.
 *
 * Child safety: for child_with_guardian pledges we store ONLY the start
 * date and participant group. A child serial, display label, or district
 * is never stored or displayed — enforced here on both save and load, so
 * even a tampered local record cannot surface child metadata.
 */

export const DEVICE_PLEDGE_KEY = "rijalul-fajr-device-pledge";
export const DEVICE_CHECKIN_KEY = "rijalul-fajr-device-checkin";
export const PLEDGE_TOTAL_DAYS = 40;

const PARTICIPANT_GROUPS: readonly ParticipantGroup[] = [
  "child_with_guardian",
  "teen",
  "youth",
  "adult",
  "guardian",
];

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export type DevicePledge = {
  version: 1;
  participantGroup: ParticipantGroup;
  /** Local calendar date (YYYY-MM-DD) the 40 days started. */
  startDate: string;
  /** Non-child only; always null for child_with_guardian. */
  serialLabel: string | null;
  isPreviewSerial: boolean;
  /** Preset card label, non-child only; always null for children. */
  label: string | null;
  /** District code for card redraw, non-child only; null for children. */
  districtCode: string | null;
};

export type DeviceCheckin = {
  version: 1;
  /** Local calendar date (YYYY-MM-DD) of the last self-reported check-in. */
  lastCheckinDate: string;
};

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Local calendar date as YYYY-MM-DD (device timezone, not UTC). */
export function todayLocalIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_REGEX.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function sanitizePledge(raw: unknown): DevicePledge | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const group = record.participantGroup;
  if (
    record.version !== 1 ||
    typeof group !== "string" ||
    !PARTICIPANT_GROUPS.includes(group as ParticipantGroup) ||
    !isValidIsoDate(record.startDate)
  ) {
    return null;
  }
  const participantGroup = group as ParticipantGroup;
  if (participantGroup === "child_with_guardian") {
    // Child: start date + group only, whatever else was in storage.
    return {
      version: 1,
      participantGroup,
      startDate: record.startDate,
      serialLabel: null,
      isPreviewSerial: false,
      label: null,
      districtCode: null,
    };
  }
  return {
    version: 1,
    participantGroup,
    startDate: record.startDate,
    serialLabel:
      typeof record.serialLabel === "string" && record.serialLabel.trim()
        ? record.serialLabel
        : null,
    isPreviewSerial: record.isPreviewSerial === true,
    label: typeof record.label === "string" && record.label.trim() ? record.label : null,
    districtCode:
      typeof record.districtCode === "string" && /^[a-z0-9_-]{2,60}$/.test(record.districtCode)
        ? record.districtCode
        : null,
  };
}

/**
 * Save the pledge on this device at pledge time. For children the caller
 * may pass whatever it has — serial/label/district are dropped here.
 * `startDate` falls back to today (the server never returns a child date).
 */
export function saveDevicePledge(
  args: {
    participantGroup: ParticipantGroup;
    startDate: string | null;
    serialLabel: string | null;
    isPreviewSerial: boolean;
    label: string | null;
    districtCode: string | null;
  },
  storage: StorageLike | null = defaultStorage()
): DevicePledge | null {
  const pledge = sanitizePledge({
    version: 1,
    participantGroup: args.participantGroup,
    startDate: isValidIsoDate(args.startDate) ? args.startDate : todayLocalIso(),
    serialLabel: args.serialLabel,
    isPreviewSerial: args.isPreviewSerial,
    label: args.label,
    districtCode: args.districtCode,
  });
  if (!pledge || !storage) {
    return pledge;
  }
  try {
    storage.setItem(DEVICE_PLEDGE_KEY, JSON.stringify(pledge));
  } catch {
    // Storage full/blocked: dashboard simply stays empty on this device.
  }
  return pledge;
}

export function loadDevicePledge(
  storage: StorageLike | null = defaultStorage()
): DevicePledge | null {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(DEVICE_PLEDGE_KEY);
    return raw ? sanitizePledge(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** Record today's self-reported check-in on this device (date only). */
export function recordDeviceCheckin(
  storage: StorageLike | null = defaultStorage(),
  now: Date = new Date()
): DeviceCheckin {
  const checkin: DeviceCheckin = { version: 1, lastCheckinDate: todayLocalIso(now) };
  if (storage) {
    try {
      storage.setItem(DEVICE_CHECKIN_KEY, JSON.stringify(checkin));
    } catch {
      // Best effort only.
    }
  }
  return checkin;
}

export function loadDeviceCheckin(
  storage: StorageLike | null = defaultStorage()
): DeviceCheckin | null {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(DEVICE_CHECKIN_KEY);
    if (!raw) {
      return null;
    }
    const record = JSON.parse(raw) as Record<string, unknown>;
    if (record.version !== 1 || !isValidIsoDate(record.lastCheckinDate)) {
      return null;
    }
    return { version: 1, lastCheckinDate: record.lastCheckinDate };
  } catch {
    return null;
  }
}

/** Remove the dashboard's pledge + check-in records from this device. */
export function clearDeviceDashboardData(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(DEVICE_PLEDGE_KEY);
    storage.removeItem(DEVICE_CHECKIN_KEY);
  } catch {
    // Nothing else we can do if storage is blocked.
  }
}

export type PledgeProgress = {
  totalDays: number;
  /** 1 on the start date, capped at totalDays; 0 before the start date. */
  dayNumber: number;
  remainingDays: number;
  percent: number;
  isComplete: boolean;
  /** Local calendar date of day 40 (YYYY-MM-DD). */
  endDate: string;
};

function isoToUtcMs(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getTime();
}

export function pledgeProgress(startDate: string, todayIso: string): PledgeProgress {
  const diffDays = Math.round((isoToUtcMs(todayIso) - isoToUtcMs(startDate)) / 86_400_000);
  const elapsed = diffDays + 1; // start date itself is day 1
  const dayNumber = Math.min(PLEDGE_TOTAL_DAYS, Math.max(0, elapsed));
  const end = new Date(isoToUtcMs(startDate) + (PLEDGE_TOTAL_DAYS - 1) * 86_400_000);
  return {
    totalDays: PLEDGE_TOTAL_DAYS,
    dayNumber,
    remainingDays: PLEDGE_TOTAL_DAYS - dayNumber,
    percent: Math.round((dayNumber / PLEDGE_TOTAL_DAYS) * 100),
    isComplete: elapsed >= PLEDGE_TOTAL_DAYS,
    endDate: end.toISOString().slice(0, 10),
  };
}
