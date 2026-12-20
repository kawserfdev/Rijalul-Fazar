import "server-only";
import { getPublicEnv } from "@/lib/env";
import { getServerSecrets } from "@/lib/env.server";

export type FeatureMode = "demo" | "supabase";

/**
 * Supabase mode requires public env plus server secrets (service-role key for
 * the allow-listed RPC writer and the dedupe salt). Anything missing or
 * malformed degrades to clearly-labelled demo mode instead of failing open.
 */
export function getFeatureMode(): FeatureMode {
  try {
    if (!getPublicEnv().isSupabaseConfigured) {
      return "demo";
    }
    getServerSecrets();
    return "supabase";
  } catch {
    return "demo";
  }
}
