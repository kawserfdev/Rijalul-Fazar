import "server-only";

/**
 * Cloudflare Turnstile bot protection for public write endpoints
 * (pledge / check-in / mosque submission).
 *
 * Safe rollout: protection is active only when BOTH
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY are set.
 * If either is absent, behaviour is unchanged — no widget is rendered
 * and no verification is enforced — so demo, local, and preview
 * environments keep working until keys are deliberately added.
 *
 * When active, verification fails closed: a missing token, a rejected
 * token, or any network/parse error refuses the write. The token and
 * secret are never logged.
 */

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const VERIFY_TIMEOUT_MS = 5_000;

export interface TurnstileConfig {
  readonly siteKey: string;
  readonly secretKey: string;
}

export interface TurnstileEnv {
  readonly NEXT_PUBLIC_TURNSTILE_SITE_KEY?: string;
  readonly TURNSTILE_SECRET_KEY?: string;
  readonly [key: string]: string | undefined;
}

function normalizeKey(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || /\s/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/** Returns the config only when both keys are present and well-formed. */
export function getTurnstileConfig(env: TurnstileEnv = process.env): TurnstileConfig | null {
  const siteKey = normalizeKey(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const secretKey = normalizeKey(env.TURNSTILE_SECRET_KEY);
  if (siteKey === null || secretKey === null) {
    return null;
  }
  return { siteKey, secretKey };
}

export function isTurnstileEnabled(env: TurnstileEnv = process.env): boolean {
  return getTurnstileConfig(env) !== null;
}

/**
 * Site key for rendering the widget, or null when protection is off.
 * Deliberately null unless the secret is also configured, so the widget
 * never appears without server-side enforcement behind it.
 */
export function getTurnstileSiteKey(env: TurnstileEnv = process.env): string | null {
  return getTurnstileConfig(env)?.siteKey ?? null;
}

export type TurnstileVerification =
  | { readonly ok: true; readonly skipped: boolean }
  | { readonly ok: false; readonly skipped: false };

/**
 * Verifies a Turnstile token with Cloudflare before rate limiting / RPC.
 * Disabled (keys absent) resolves ok with `skipped: true`. Enabled with a
 * missing/invalid token, or any verification error, resolves not-ok so
 * callers refuse the write (fail closed).
 */
export async function verifyTurnstileToken(
  token: string | null | undefined,
  options: {
    readonly remoteIp?: string | null;
    readonly env?: TurnstileEnv;
    readonly fetchImpl?: typeof fetch;
  } = {}
): Promise<TurnstileVerification> {
  const config = getTurnstileConfig(options.env ?? process.env);
  if (config === null) {
    return { ok: true, skipped: true };
  }

  const response = typeof token === "string" ? token.trim() : "";
  if (response.length === 0) {
    return { ok: false, skipped: false };
  }

  const body = new URLSearchParams({ secret: config.secretKey, response });
  if (options.remoteIp) {
    body.set("remoteip", options.remoteIp);
  }

  try {
    const fetchImpl = options.fetchImpl ?? fetch;
    const result = await fetchImpl(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    if (!result.ok) {
      return { ok: false, skipped: false };
    }
    const data: unknown = await result.json();
    const success =
      typeof data === "object" && data !== null && "success" in data && data.success === true;
    return success ? { ok: true, skipped: false } : { ok: false, skipped: false };
  } catch {
    // Network error, timeout, or malformed JSON: fail closed.
    return { ok: false, skipped: false };
  }
}
