import "server-only";
import { isAdminEmail } from "@/lib/admin/allowlist";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchMosqueIdsForEmail, fetchVerifiedMosquesWithAdmins } from "./data.server";

export type MosqueAdminAuthState =
  | { status: "anonymous" }
  | { status: "denied"; email: string }
  | { status: "mosque-admin"; email: string; mosqueIds: string[] }
  | { status: "super-admin"; email: string; mosqueIds: string[] };

/**
 * Server-side Mosque Admin check. Authenticated email must be invited
 * (mosque_admins) or on the Super Admin allowlist (sees all verified
 * mosques). Anyone else gets denied with no data — fail closed.
 */
export async function getMosqueAdminAuthState(): Promise<MosqueAdminAuthState> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) {
      return { status: "anonymous" };
    }
    if (isAdminEmail(user.email, process.env.ADMIN_EMAILS)) {
      const verified = await fetchVerifiedMosquesWithAdmins();
      return {
        status: "super-admin",
        email: user.email,
        mosqueIds: verified.map((mosque) => mosque.id),
      };
    }
    const mosqueIds = await fetchMosqueIdsForEmail(user.email);
    if (mosqueIds.length === 0) {
      return { status: "denied", email: user.email };
    }
    return { status: "mosque-admin", email: user.email, mosqueIds };
  } catch {
    return { status: "anonymous" };
  }
}
