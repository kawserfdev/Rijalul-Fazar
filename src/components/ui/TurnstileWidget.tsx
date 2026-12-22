"use client";

import { useEffect, useRef, useState } from "react";
import { ActionButton } from "@/components/ui/PendingButton";

/**
 * Cloudflare Turnstile widget, rendered explicitly without any npm
 * dependency. Renders nothing when `siteKey` is null (protection off),
 * so forms behave exactly as before until keys are configured.
 *
 * The parent form owns the token via `onToken`, sends it with the
 * submission, and bumps `resetSignal` after each submit attempt so a
 * fresh single-use token is issued.
 */

interface TurnstileRenderOptions {
  sitekey: string;
  language?: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "compact" | "flexible";
  callback: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) {
    return Promise.resolve();
  }
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.turnstile) {
        resolve();
      } else {
        scriptPromise = null;
        reject(new Error("Turnstile script loaded without API"));
      }
    };
    script.onerror = () => {
      // Allow a later retry (e.g. after a transient network failure).
      scriptPromise = null;
      script.remove();
      reject(new Error("Turnstile script failed to load"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

type WidgetStatus = "loading" | "ready" | "error";

export function TurnstileWidget({
  siteKey,
  onToken,
  resetSignal = 0,
}: {
  siteKey: string | null;
  onToken: (token: string | null) => void;
  resetSignal?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const lastResetRef = useRef(resetSignal);
  const [status, setStatus] = useState<WidgetStatus>("loading");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!siteKey) {
      return;
    }
    let cancelled = false;

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile || widgetIdRef.current) {
          return;
        }
        try {
          widgetIdRef.current = window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            language: "bn",
            theme: "light",
            size: "flexible",
            callback: (token) => {
              setStatus("ready");
              onTokenRef.current(token);
            },
            "expired-callback": () => {
              onTokenRef.current(null);
            },
            "error-callback": () => {
              onTokenRef.current(null);
              setStatus("error");
            },
          });
        } catch {
          if (!cancelled) {
            onTokenRef.current(null);
            setStatus("error");
          }
          return;
        }
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) {
          onTokenRef.current(null);
          setStatus("error");
        }
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = null;
    };
  }, [siteKey, retryCount]);

  useEffect(() => {
    if (resetSignal === lastResetRef.current) {
      return;
    }
    lastResetRef.current = resetSignal;
    onTokenRef.current(null);
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetSignal]);

  if (!siteKey) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div ref={containerRef} className="min-h-[65px] w-full" aria-label="নিরাপত্তা যাচাই" />
      {status === "loading" ? (
        <p aria-live="polite" className="text-sm leading-[1.7] text-slate-600">
          নিরাপত্তা যাচাই লোড হচ্ছে…
        </p>
      ) : null}
      {status === "error" ? (
        <div role="alert" className="space-y-2">
          <p className="text-sm leading-[1.7] text-red-800">
            নিরাপত্তা যাচাই লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন, বিজ্ঞাপন-রোধী (ad-blocker) থাকলে
            এই সাইটের জন্য বন্ধ করে আবার চেষ্টা করুন।
          </p>
          <ActionButton
            onClick={() => {
              setStatus("loading");
              setRetryCount((count) => count + 1);
            }}
            className="min-h-11 rounded-xl border border-emerald-800 px-4 py-2 font-semibold text-emerald-900 hover:bg-emerald-50"
          >
            আবার চেষ্টা করুন
          </ActionButton>
        </div>
      ) : (
        <p className="text-sm leading-[1.7] text-slate-600">
          জমা দেওয়ার আগে নিরাপত্তা যাচাই সম্পন্ন করুন।
        </p>
      )}
    </div>
  );
}
