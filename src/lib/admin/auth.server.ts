import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAdminEmail } from "./allowlist";

export type AdminAuthState =
  | { status: "anonymous" }
  | { status: "denied"; email: string }
  | { status: "admin"; email: string };

/**
 * Server-side Super Admin check. Authentication via Supabase Auth session
 * cookies; authorization via ADMIN_EMAILS allowlist (fail closed).
 */
export async function getAdminAuthState(): Promise<AdminAuthState> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) {
      return { status: "anonymous" };
    }
    if (!isAdminEmail(user.email, process.env.ADMIN_EMAILS)) {
      return { status: "denied", email: user.email };
    }
    return { status: "admin", email: user.email };
  } catch {
    return { status: "anonymous" };
  }
}
