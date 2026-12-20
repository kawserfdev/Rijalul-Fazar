import "server-only";
import { createClient, type PostgrestError } from "@supabase/supabase-js";
import { getRequiredPublicSupabaseEnv } from "@/lib/env";
import { getSupabaseServiceRoleKey } from "@/lib/env.server";
import type {
  CheckRateLimitArgs,
  CheckRateLimitResult,
  Database,
  SubmitMosqueSubmissionArgs,
  SubmitMosqueSubmissionResult,
  SubmitPublicPledgeArgs,
  SubmitPublicPledgeResult,
  SubmitSelfReportedCheckinArgs,
  SubmitSelfReportedCheckinResult,
} from "@/types/database";

export const ALLOWED_SERVER_RPCS = [
  "submit_public_pledge",
  "submit_self_reported_checkin",
  "check_rate_limit",
  "submit_mosque_submission",
] as const;

export type AllowedServerRpcName = (typeof ALLOWED_SERVER_RPCS)[number];

export interface RpcCallResult<T> {
  data: T | null;
  error: PostgrestError | null;
}

/**
 * Internal-only privileged client factory.
 * Intentionally NOT exported: callers may only invoke explicitly allow-listed RPC wrappers below.
 */
function createPrivateRpcClient() {
  const { supabaseUrl } = getRequiredPublicSupabaseEnv();
  const serviceRoleKey = getSupabaseServiceRoleKey();

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Invokes the planned `submit_public_pledge` SECURITY DEFINER RPC.
 * Caller must perform Zod validation, rate limiting, and dedupe hashing first.
 */
export async function callSubmitPublicPledge(
  args: SubmitPublicPledgeArgs
): Promise<RpcCallResult<SubmitPublicPledgeResult>> {
  const client = createPrivateRpcClient();
  const { data, error } = await client.rpc("submit_public_pledge", args);
  const firstRow = Array.isArray(data) ? (data[0] ?? null) : null;

  return {
    data: firstRow,
    error,
  };
}

/**
 * Invokes the planned `submit_self_reported_checkin` SECURITY DEFINER RPC.
 * Hardcodes self-reported semantics; verified mosque attendance writes remain disabled.
 */
export async function callSubmitSelfReportedCheckin(
  args: SubmitSelfReportedCheckinArgs
): Promise<RpcCallResult<SubmitSelfReportedCheckinResult>> {
  const client = createPrivateRpcClient();
  const { data, error } = await client.rpc("submit_self_reported_checkin", args);
  const firstRow = Array.isArray(data) ? (data[0] ?? null) : null;

  return {
    data: firstRow,
    error,
  };
}

/**
 * Invokes the `check_rate_limit` SECURITY DEFINER RPC (migration
 * 20261220000100, not yet applied to Supabase). Caller must pass only an
 * HMAC-hashed client key — never a raw token, contact, or IP address.
 */
export async function callCheckRateLimit(
  args: CheckRateLimitArgs
): Promise<RpcCallResult<CheckRateLimitResult>> {
  const client = createPrivateRpcClient();
  const { data, error } = await client.rpc("check_rate_limit", args);
  const firstRow = Array.isArray(data) ? (data[0] ?? null) : null;

  return {
    data: firstRow,
    error,
  };
}

/**
 * Invokes the `submit_mosque_submission` SECURITY DEFINER RPC (migration
 * 20261220000100, not yet applied to Supabase). The mosque is stored as
 * pending + inactive for moderation; organizer contact stays in the private
 * schema and is never returned by this RPC.
 */
export async function callSubmitMosqueSubmission(
  args: SubmitMosqueSubmissionArgs
): Promise<RpcCallResult<SubmitMosqueSubmissionResult>> {
  const client = createPrivateRpcClient();
  const { data, error } = await client.rpc("submit_mosque_submission", args);
  const firstRow = Array.isArray(data) ? (data[0] ?? null) : null;

  return {
    data: firstRow,
    error,
  };
}
