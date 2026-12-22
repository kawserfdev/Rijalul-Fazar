"use client";

import { useEffect, useState } from "react";
import { PendingLink } from "@/components/ui/PendingButton";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

/**
 * Prominent profile/login button. Logged in: avatar + "প্রোফাইল" → /my.
 * Logged out (or demo mode): avatar + "Login" → /login.
 * Uses PendingLink so the site-wide button loading rule applies.
 */
export function ProfileButton({
  loggedIn: initialLoggedIn,
  variant = "header",
}: {
  loggedIn: boolean;
  variant?: "header" | "hero";
}) {
  // Server renders the initial state; the client refresh keeps the
  // button correct on statically prerendered pages after login/logout.
  const [loggedIn, setLoggedIn] = useState(initialLoggedIn);
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | undefined;
    try {
      const supabase = createSupabaseBrowserClient();
      supabase.auth
        .getSession()
        .then(({ data }) => setLoggedIn(Boolean(data.session?.user)))
        .catch(() => undefined);
      subscription = supabase.auth.onAuthStateChange((_event, session) => {
        setLoggedIn(Boolean(session?.user));
      }).data.subscription;
    } catch {
      // Demo mode (no Supabase env): keep the server-rendered state.
    }
    return () => subscription?.unsubscribe();
  }, []);
  const href = loggedIn ? "/my" : "/login";
  const label = loggedIn ? "প্রোফাইল" : "Login";
  // Warm gold with dark ink, per the design system login CTA.
  const className =
    variant === "hero"
      ? "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-button border border-border-sage bg-white px-5 py-2.5 text-sm font-semibold text-emerald-deep no-underline transition-colors hover:bg-sage"
      : "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-button bg-gold px-4 py-2 text-sm font-bold text-ink no-underline transition-colors hover:bg-gold-highlight";
  return (
    <PendingLink href={href} className={className}>
      <span
        aria-hidden="true"
        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
          variant === "hero" ? "bg-emerald-deep text-white" : "bg-ink/10 text-ink"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
        </svg>
      </span>
      {label}
    </PendingLink>
  );
}
