import { z } from "zod";

export interface PublicSupabaseEnv {
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  isSupabaseConfigured: boolean;
}

export interface RequiredPublicSupabaseEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

const LOCAL_DEV_HOSTS = new Set(["localhost", "127.0.0.1"]);

function normalizeOptional(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

function isValidSupabaseUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:") {
      return true;
    }
    if (parsed.protocol === "http:") {
      return LOCAL_DEV_HOSTS.has(parsed.hostname);
    }
    return false;
  } catch {
    return false;
  }
}

function hasNoWhitespace(value: string): boolean {
  return !/\s/.test(value);
}

const supabaseUrlSchema = z
  .string()
  .refine(
    isValidSupabaseUrl,
    "Invalid public environment variable: NEXT_PUBLIC_SUPABASE_URL must be a valid https URL or local development URL."
  );

const supabaseAnonKeySchema = z
  .string()
  .min(1, "Invalid public environment variable: NEXT_PUBLIC_SUPABASE_ANON_KEY cannot be empty.")
  .refine(
    hasNoWhitespace,
    "Invalid public environment variable: NEXT_PUBLIC_SUPABASE_ANON_KEY must not contain whitespace."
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
 * Lazily validates optional public Supabase environment variables.
 * Safe for both browser and server code; never throws when variables are unset.
 */
export function getPublicEnv(): PublicSupabaseEnv {
  const rawSupabaseUrl = normalizeOptional(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseUrl = rawSupabaseUrl
    ? parseOrThrow(supabaseUrlSchema, rawSupabaseUrl, "Invalid NEXT_PUBLIC_SUPABASE_URL.")
    : null;

  const rawSupabaseAnonKey = normalizeOptional(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const supabaseAnonKey = rawSupabaseAnonKey
    ? parseOrThrow(
        supabaseAnonKeySchema,
        rawSupabaseAnonKey,
        "Invalid NEXT_PUBLIC_SUPABASE_ANON_KEY."
      )
    : null;

  return {
    supabaseUrl,
    supabaseAnonKey,
    isSupabaseConfigured: supabaseUrl !== null && supabaseAnonKey !== null,
  };
}

/**
 * Lazily validates and returns required public Supabase settings when a caller needs them.
 */
export function getRequiredPublicSupabaseEnv(): RequiredPublicSupabaseEnv {
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();

  if (!supabaseUrl) {
    throw new Error("Missing required public environment variable: NEXT_PUBLIC_SUPABASE_URL.");
  }
  if (!supabaseAnonKey) {
    throw new Error("Missing required public environment variable: NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }

  return {
    supabaseUrl,
    supabaseAnonKey,
  };
}
