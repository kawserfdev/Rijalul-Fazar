export type AppErrorCode =
  "VALIDATION_ERROR" | "DUPLICATE_SUBMISSION" | "RATE_LIMITED" | "INTERNAL_ERROR";

export interface SafeAppError {
  readonly code: AppErrorCode;
  readonly httpStatus: number;
  readonly messageBn: string;
  readonly messageEn: string;
}

/**
 * PROVISIONAL SQL deduplication constraint names.
 * Must be aligned with authoritative Phase 1B-D migrations (`0001_initial_schema.sql`)
 * and verified in Phase 1B-E database tests. Unknown or mismatched names map safely to INTERNAL_ERROR.
 */
export const PROVISIONAL_DEDUPE_CONSTRAINTS = new Set<string>([
  "pledges_start_date_dedupe_hash_key",
  "daily_checkins_prayer_date_dedupe_hash_key",
]);

/**
 * PROVISIONAL SQL user-input check constraint names.
 * Must be aligned with authoritative Phase 1B-D migrations (`0001_initial_schema.sql`)
 * and verified in Phase 1B-E database tests. Unknown or mismatched names map safely to INTERNAL_ERROR.
 */
export const PROVISIONAL_USER_INPUT_CHECK_CONSTRAINTS = new Set<string>([
  "pledges_child_guardian_check",
  "pledges_display_label_check",
  "daily_checkins_district_code_check",
  "daily_checkins_upazila_code_check",
  "mosques_name_bn_check",
  "mosques_district_code_check",
  "mosques_upazila_code_check",
  "mosque_submission_contacts_contact_check",
]);

const CONSTRAINT_NAME_EXTRACT_REGEX = /constraint\s+"([a-zA-Z0-9_]+)"/;

const SAFE_DUPLICATE_ERROR: SafeAppError = {
  code: "DUPLICATE_SUBMISSION",
  httpStatus: 409,
  messageBn: "আজকের জন্য এই তথ্য ইতিমধ্যেই জমা হয়েছে।",
  messageEn: "This submission has already been recorded for today.",
};

const SAFE_VALIDATION_ERROR: SafeAppError = {
  code: "VALIDATION_ERROR",
  httpStatus: 400,
  messageBn: "প্রদত্ত তথ্য সঠিক নয়। অনুগ্রহ করে যাচাই করে আবার চেষ্টা করুন।",
  messageEn: "The submitted input is invalid. Please review and try again.",
};

const SAFE_INTERNAL_ERROR: SafeAppError = {
  code: "INTERNAL_ERROR",
  httpStatus: 500,
  messageBn: "দুঃখিত, এই মুহূর্তে অনুরোধটি সম্পন্ন করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।",
  messageEn: "Sorry, your request could not be completed right now. Please try again later.",
};

interface DatabaseErrorShape {
  code?: unknown;
  constraint?: unknown;
  message?: unknown;
  details?: unknown;
}

function asDatabaseErrorShape(error: unknown): DatabaseErrorShape | null {
  if (typeof error !== "object" || error === null) {
    return null;
  }
  return error as DatabaseErrorShape;
}

function extractConstraintName(err: DatabaseErrorShape): string | null {
  if (typeof err.constraint === "string" && err.constraint.length > 0) {
    return err.constraint;
  }

  for (const field of [err.message, err.details]) {
    if (typeof field === "string") {
      const match = CONSTRAINT_NAME_EXTRACT_REGEX.exec(field);
      if (match?.[1]) {
        return match[1];
      }
    }
  }

  return null;
}

/**
 * Maps PostgREST, PostgreSQL, or unknown errors to a sanitized public `SafeAppError`.
 *
 * Security invariants:
 * - Never exposes raw database messages, details, hints, constraint names, SQL,
 *   schema/table names, secrets, or stack traces.
 * - Maps `23505` to `DUPLICATE_SUBMISSION` ONLY for recognized deduplication constraints.
 * - Maps `23514` to `VALIDATION_ERROR` ONLY for recognized user-input check constraints.
 * - Does not classify SQLSTATE `22P02` from raw `err.message` text; ambiguous or unverified
 *   `22P02` errors (including UUID and `participant_group` enum failures without trusted
 *   internal context) return generic `INTERNAL_ERROR`.
 * - Permission errors (`42501`), unknown constraints, and ambiguous/internal failures
 *   always return generic `INTERNAL_ERROR`.
 */
export function mapRpcErrorToSafeError(error: unknown): SafeAppError {
  const err = asDatabaseErrorShape(error);
  if (!err || typeof err.code !== "string") {
    return SAFE_INTERNAL_ERROR;
  }

  if (err.code === "23505") {
    const constraint = extractConstraintName(err);
    if (constraint && PROVISIONAL_DEDUPE_CONSTRAINTS.has(constraint)) {
      return SAFE_DUPLICATE_ERROR;
    }
    return SAFE_INTERNAL_ERROR;
  }

  if (err.code === "23514") {
    const constraint = extractConstraintName(err);
    if (constraint && PROVISIONAL_USER_INPUT_CHECK_CONSTRAINTS.has(constraint)) {
      return SAFE_VALIDATION_ERROR;
    }
    return SAFE_INTERNAL_ERROR;
  }

  // 22P02 (unverified without trusted internal context), 42501 (permission/RLS),
  // 23502, 23503, PostgREST errors, and all other codes
  return SAFE_INTERNAL_ERROR;
}
