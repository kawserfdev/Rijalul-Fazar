import "server-only";
import { z } from "zod";

export interface ServerSecrets {
  supabaseServiceRoleKey: string;
  checkinDedupeSalt: string;
}

function normalizeOptional(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

function hasNoWhitespace(value: string): boolean {
  return !/\s/.test(value);
}

const serviceRoleKeySchema = z
  .string()
  .min(
    20,
    "Malformed server environment variable: SUPABASE_SERVICE_ROLE_KEY must be at least 20 characters."
  )
  .refine(
    hasNoWhitespace,
    "Malformed server environment variable: SUPABASE_SERVICE_ROLE_KEY must not contain whitespace."
  );

const checkinDedupeSaltSchema = z
  .string()
  .min(
    32,
    "Malformed server environment variable: CHECKIN_DEDUPE_SALT must be at least 32 characters."
  )
  .refine(
    hasNoWhitespace,
    "Malformed server environment variable: CHECKIN_DEDUPE_SALT must not contain whitespace."
  );

function parseOrThrow<T>(schema: z.ZodType<T>, value: string, fallbackMessage: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const firstIssue = result.error.issues[0]?.message ?? fallbackMessage;
    throw new Error(firstIssue);
  }
  return result.data;
}

/**
 * Lazily validates and returns SUPABASE_SERVICE_ROLE_KEY on the server only.
 * Never logs or echoes secret values in error messages.
 */
export function getSupabaseServiceRoleKey(): string {
  const rawKey = normalizeOptional(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!rawKey) {
    throw new Error("Missing required server environment variable: SUPABASE_SERVICE_ROLE_KEY.");
  }

  const key = parseOrThrow(
    serviceRoleKeySchema,
    rawKey,
    "Malformed server environment variable: SUPABASE_SERVICE_ROLE_KEY."
  );

  const anonKey = normalizeOptional(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (anonKey && key === anonKey) {
    throw new Error(
      "Invalid server environment configuration: SUPABASE_SERVICE_ROLE_KEY must not match NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  return key;
}

/**
 * Lazily validates and returns CHECKIN_DEDUPE_SALT (minimum 32 chars) on the server only.
 * Never logs or echoes secret values in error messages.
 */
export function getCheckinDedupeSalt(): string {
  const rawSalt = normalizeOptional(process.env.CHECKIN_DEDUPE_SALT);
  if (!rawSalt) {
    throw new Error("Missing required server environment variable: CHECKIN_DEDUPE_SALT.");
  }

  return parseOrThrow(
    checkinDedupeSaltSchema,
    rawSalt,
    "Malformed server environment variable: CHECKIN_DEDUPE_SALT."
  );
}

/**
 * Lazily validates and returns all privileged server-only secrets together.
 */
export function getServerSecrets(): ServerSecrets {
  return {
    supabaseServiceRoleKey: getSupabaseServiceRoleKey(),
    checkinDedupeSalt: getCheckinDedupeSalt(),
  };
}
