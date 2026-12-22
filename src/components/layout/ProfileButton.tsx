"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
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
  const label = loggedIn ? "প্রোফাইল" : "লগইন / নিবন্ধন";
  // Warm gold with dark ink, per the design system login CTA.
  const className =
    variant === "hero"
      ? "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-button border border-border-sage bg-white px-5 py-2.5 text-sm font-semibold text-emerald-deep no-underline transition-colors hover:bg-sage"
      : "inline-flex min-h-10 min-w-11 items-center justify-center gap-1 rounded-md bg-gold px-4 py-2 font-label text-label-lg text-ink no-underline transition-colors hover:bg-gold-highlight";
  return (
    <PendingLink href={href} className={className}>
      <Icon name="person" size={20} />
      {label}
    </PendingLink>
  );
}
