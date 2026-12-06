import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getRequiredPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

const READ_ONLY_COOKIE_ERROR_SUBSTRING =
  "Cookies can only be modified in a Server Action or Route Handler";

function isReadOnlyCookieContextError(error: unknown): boolean {
  return error instanceof Error && error.message.includes(READ_ONLY_COOKIE_ERROR_SUBSTRING);
}

/**
 * Creates a per-request typed Supabase server client using only public anon credentials
 * and Next.js 16 asynchronous cookies(). Never accesses SUPABASE_SERVICE_ROLE_KEY.
 */
export async function createSupabaseServerClient() {
  const { supabaseUrl, supabaseAnonKey } = getRequiredPublicSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          try {
            cookieStore.set(name, value, options);
          } catch (error) {
            if (isReadOnlyCookieContextError(error)) {
              // Expected when called from a Server Component render where response headers are read-only.
              continue;
            }
            throw error;
          }
        }
      },
    },
  });
}
