import { createBrowserClient } from "@supabase/ssr";
import { getRequiredPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Creates a typed browser Supabase client using only public anon credentials.
 * Access is governed strictly by Supabase Row Level Security (RLS).
 */
export function createSupabaseBrowserClient() {
  const { supabaseUrl, supabaseAnonKey } = getRequiredPublicSupabaseEnv();
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
}
