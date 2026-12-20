import "server-only";
import { createHash } from "node:crypto";
import type { MosqueSubmissionInput } from "@/lib/validation/mosque";

/**
 * In-memory demo store, used only when Supabase env vars are unset.
 * Data resets on server restart and is labelled as demo in the UI.
 * Kept on globalThis so dev hot-reloads do not wipe it between requests.
 * Raw client tokens are never stored — only a SHA-256 demo hash.
 */
type DemoState = {
  checkinKeys: Set<string>;
  districtCounts: Map<string, number>;
  pledgeKeys: Set<string>;
  pledgeCounter: number;
  pendingMosques: Array<MosqueSubmissionInput & { submittedAt: string }>;
};

const globalStore = globalThis as typeof globalThis & { __rijalulDemo?: DemoState };

function state(): DemoState {
  globalStore.__rijalulDemo ??= {
    checkinKeys: new Set(),
    districtCounts: new Map(),
    pledgeKeys: new Set(),
    pledgeCounter: 0,
    pendingMosques: [],
  };
  return globalStore.__rijalulDemo;
}

function demoHash(scope: string, date: string, clientToken: string): string {
  return createHash("sha256").update(`demo|${scope}|${date}|${clientToken}`).digest("hex");
}

/** Returns true if this is the token's first check-in today. */
export function demoRecordCheckin(
  clientToken: string,
  date: string,
  districtCode: string
): boolean {
  const s = state();
  const key = demoHash("checkin", date, clientToken);
  if (s.checkinKeys.has(key)) {
    return false;
  }
  s.checkinKeys.add(key);
  const countKey = `${date}:${districtCode}`;
  s.districtCounts.set(countKey, (s.districtCounts.get(countKey) ?? 0) + 1);
  return true;
}

export function demoDistrictTotals(date: string): Array<{ districtCode: string; total: number }> {
  const totals: Array<{ districtCode: string; total: number }> = [];
  for (const [key, total] of state().districtCounts) {
    const [entryDate, districtCode] = key.split(":");
    if (entryDate === date && districtCode) {
      totals.push({ districtCode, total });
    }
  }
  return totals.sort((a, b) => b.total - a.total);
}

/**
 * Preview serial counter — local only, never a real global serial.
 * Returns null when the token already pledged today (demo dedupe).
 */
export function demoNextPledgeSerial(clientToken: string, date: string): number | null {
  const s = state();
  const key = demoHash("pledge", date, clientToken);
  if (s.pledgeKeys.has(key)) {
    return null;
  }
  s.pledgeKeys.add(key);
  s.pledgeCounter += 1;
  return s.pledgeCounter;
}

export function demoSubmitMosque(input: MosqueSubmissionInput): void {
  state().pendingMosques.push({ ...input, submittedAt: new Date().toISOString() });
}
