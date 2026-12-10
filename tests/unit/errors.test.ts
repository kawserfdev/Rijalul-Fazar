// @vitest-environment node
import { describe, expect, it } from "vitest";
import { mapRpcErrorToSafeError } from "@/lib/security/errors";

describe("sanitized database/RPC error mapping (src/lib/security/errors.ts)", () => {
  it("maps 23505 to DUPLICATE_SUBMISSION only for provisional deduplication constraints", () => {
    const pledgeDup = mapRpcErrorToSafeError({
      code: "23505",
      message:
        'duplicate key value violates unique constraint "pledges_start_date_dedupe_hash_key"',
      details: "Key (start_date, dedupe_hash)=(2026-12-06, deadbeef) already exists.",
    });
    expect(pledgeDup.code).toBe("DUPLICATE_SUBMISSION");
    expect(pledgeDup.httpStatus).toBe(409);

    const checkinDup = mapRpcErrorToSafeError({
      code: "23505",
      constraint: "daily_checkins_prayer_date_dedupe_hash_key",
      message: "duplicate key value",
    });
    expect(checkinDup.code).toBe("DUPLICATE_SUBMISSION");
    expect(checkinDup.httpStatus).toBe(409);

    const unrecognizedDup = mapRpcErrorToSafeError({
      code: "23505",
      constraint: "mosques_slug_key",
      message: 'duplicate key value violates unique constraint "mosques_slug_key"',
    });
    expect(unrecognizedDup.code).toBe("INTERNAL_ERROR");
    expect(unrecognizedDup.httpStatus).toBe(500);
  });

  it("maps 23514 to VALIDATION_ERROR only for provisional user-input check constraints", () => {
    const knownCheck = mapRpcErrorToSafeError({
      code: "23514",
      message:
        'new row for relation "pledges" violates check constraint "pledges_child_guardian_check"',
    });
    expect(knownCheck.code).toBe("VALIDATION_ERROR");
    expect(knownCheck.httpStatus).toBe(400);

    const unknownCheck = mapRpcErrorToSafeError({
      code: "23514",
      constraint: "some_internal_invariant_check",
      message: 'violates check constraint "some_internal_invariant_check"',
    });
    expect(unknownCheck.code).toBe("INTERNAL_ERROR");
    expect(unknownCheck.httpStatus).toBe(500);
  });

  it("returns generic INTERNAL_ERROR for 22P02 because raw message text alone cannot establish a user-input failure", () => {
    const uuidFailure = mapRpcErrorToSafeError({
      code: "22P02",
      message: 'invalid input syntax for type uuid: "not-a-uuid"',
    });
    expect(uuidFailure.code).toBe("INTERNAL_ERROR");
    expect(uuidFailure.httpStatus).toBe(500);

    const qualifiedEnumFailure = mapRpcErrorToSafeError({
      code: "22P02",
      message: 'invalid input value for enum public.participant_group: "invalid"',
    });
    expect(qualifiedEnumFailure.code).toBe("INTERNAL_ERROR");
    expect(qualifiedEnumFailure.httpStatus).toBe(500);

    const unqualifiedEnumFailure = mapRpcErrorToSafeError({
      code: "22P02",
      message: 'invalid input value for enum participant_group: "invalid"',
    });
    expect(unqualifiedEnumFailure.code).toBe("INTERNAL_ERROR");
    expect(unqualifiedEnumFailure.httpStatus).toBe(500);

    const internalIntFailure = mapRpcErrorToSafeError({
      code: "22P02",
      message: 'invalid input syntax for type integer: "abc"',
    });
    expect(internalIntFailure.code).toBe("INTERNAL_ERROR");
    expect(internalIntFailure.httpStatus).toBe(500);

    const noisyDetails22P02 = mapRpcErrorToSafeError({
      code: "22P02",
      message: 'invalid input syntax for type uuid: "00000000-bad"',
      details: "participant_group input parse failed",
      hint: "Provide a valid UUID",
    });
    expect(noisyDetails22P02.code).toBe("INTERNAL_ERROR");
    expect(noisyDetails22P02.httpStatus).toBe(500);

    const emptyMessage22P02 = mapRpcErrorToSafeError({
      code: "22P02",
      message: "",
    });
    expect(emptyMessage22P02.code).toBe("INTERNAL_ERROR");
    expect(emptyMessage22P02.httpStatus).toBe(500);
  });

  it("maps 42501 permission errors, foreign-key/not-null errors, and unknown throws to INTERNAL_ERROR", () => {
    expect(
      mapRpcErrorToSafeError({
        code: "42501",
        message: "permission denied for table daily_checkins",
      }).code
    ).toBe("INTERNAL_ERROR");
    expect(mapRpcErrorToSafeError({ code: "23502", message: "null value in column" }).code).toBe(
      "INTERNAL_ERROR"
    );
    expect(mapRpcErrorToSafeError({ code: "23503", message: "foreign key violation" }).code).toBe(
      "INTERNAL_ERROR"
    );
    expect(mapRpcErrorToSafeError(new Error("ECONNREFUSED")).code).toBe("INTERNAL_ERROR");
    expect(mapRpcErrorToSafeError("unexpected string throw").code).toBe("INTERNAL_ERROR");
    expect(mapRpcErrorToSafeError(null).code).toBe("INTERNAL_ERROR");
  });

  it("never exposes raw messages, details, hints, constraint names, SQL, or secrets", () => {
    const noisyError = {
      code: "23505",
      constraint: "pledges_start_date_dedupe_hash_key",
      message:
        'duplicate key value violates unique constraint "pledges_start_date_dedupe_hash_key"',
      details: "Key (dedupe_hash)=(SENTINEL_HASH_999) in public.pledges already exists.",
      hint: "GRANT INSERT ON public.pledges TO service_role",
      stack: "Error at /Users/mhl/secret/path.ts:42",
    };

    const serialized = JSON.stringify(mapRpcErrorToSafeError(noisyError));

    expect(serialized).not.toContain("pledges_start_date_dedupe_hash_key");
    expect(serialized).not.toContain("SENTINEL_HASH_999");
    expect(serialized).not.toContain("public.pledges");
    expect(serialized).not.toContain("GRANT INSERT");
    expect(serialized).not.toContain("service_role");
    expect(serialized).not.toContain("/Users/mhl/");
  });
});
