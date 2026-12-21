/**
 * Pure Mosque Admin access helpers. Invite emails are stored normalized
 * (trimmed, lowercased); membership is checked server-side against the
 * authenticated email. No child data ever flows through here — stats are
 * aggregate counts only.
 */
export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function isValidInviteEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email);
  return (
    normalized.length >= 3 &&
    normalized.length <= 120 &&
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)
  );
}

export interface MosqueAdminGrant {
  mosque_id: string;
  email: string;
}

/** Mosque ids the given email may administer, from grant rows. */
export function mosqueIdsForEmail(
  email: string | null | undefined,
  grants: MosqueAdminGrant[]
): string[] {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    return [];
  }
  return grants
    .filter((grant) => normalizeEmail(grant.email) === normalized)
    .map((grant) => grant.mosque_id);
}

/** Own-mosque isolation: an admin may only touch mosques in their list. */
export function canAccessMosque(mosqueId: string, allowedMosqueIds: string[]): boolean {
  return allowedMosqueIds.includes(mosqueId);
}

export interface MosqueAggregateStats {
  /** Pledges linked to this mosque (all groups, count only). */
  mosquePledges: number;
  /** Child pledges linked to this mosque — aggregate count only. */
  childPledges: number;
  /** Today's self-reported check-ins linked to this mosque. */
  todayMosqueCheckins: number;
  /** Today's self-reported check-ins in the mosque's district. */
  todayDistrictCheckins: number;
}
