"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";

/**
 * Standing UI rule (user, 2026-12-21): EVERY button on this site —
 * current and future — must show a visible loading state on click:
 * spinner + "অপেক্ষা করুন…", disabled, no double click.
 * Use PendingButton for form submits (server actions), ActionButton
 * for client-side actions, and PendingLink for navigation links.
 * Do not add a raw <button> or <Link> without a pending state.
 */

export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

function PendingContent({ pendingText }: { pendingText: string }) {
  return (
    <>
      <Spinner />
      <span>{pendingText}</span>
    </>
  );
}

/** Submit button for <form action={...}> server actions. */
export function PendingButton({
  children,
  pendingText = "অপেক্ষা করুন…",
  className = "",
}: {
  children: ReactNode;
  pendingText?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`inline-flex items-center justify-center gap-2 disabled:cursor-wait disabled:opacity-60 ${className}`}
    >
      {pending ? <PendingContent pendingText={pendingText} /> : children}
    </button>
  );
}

/**
 * Button for client-side actions. Pending state comes from the
 * `pending` prop (e.g. a submitting flag) and/or its own click:
 * instant local actions still show a brief pressed state so the
 * click is visibly registered, and double clicks are ignored.
 */
export function ActionButton({
  children,
  pendingText = "অপেক্ষা করুন…",
  className = "",
  type = "button",
  disabled = false,
  pending = false,
  onClick,
  role,
  "aria-checked": ariaChecked,
  "aria-label": ariaLabel,
  "aria-expanded": ariaExpanded,
}: {
  children: ReactNode;
  pendingText?: string;
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  pending?: boolean;
  onClick?: () => unknown;
  role?: string;
  "aria-checked"?: boolean;
  "aria-label"?: string;
  "aria-expanded"?: boolean;
}) {
  const [clicked, setClicked] = useState(false);
  const busyRef = useRef(false);
  const isPending = pending || clicked;

  async function handleClick() {
    if (busyRef.current || pending) return;
    busyRef.current = true;
    setClicked(true);
    const started = Date.now();
    // Safety: never stay stuck if onClick hangs and never settles.
    const safety = setTimeout(() => {
      busyRef.current = false;
      setClicked(false);
    }, 15000);
    try {
      await onClick?.();
    } finally {
      clearTimeout(safety);
      const remaining = 400 - (Date.now() - started);
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }
      busyRef.current = false;
      setClicked(false);
    }
  }

  return (
    <button
      type={type}
      disabled={disabled || isPending}
      aria-busy={isPending}
      role={role}
      aria-checked={ariaChecked}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      onClick={type === "submit" ? undefined : handleClick}
      className={`inline-flex items-center justify-center gap-2 disabled:cursor-wait disabled:opacity-60 ${className}`}
    >
      {isPending ? <PendingContent pendingText={pendingText} /> : children}
    </button>
  );
}

/**
 * Navigation link with a visible pending state: on click it shows
 * spinner + "অপেক্ষা করুন…" and ignores further clicks until the
 * next page renders. Only the clicked link shows pending. The state
 * resets as soon as the pathname changes (the header/footer layout
 * persists across navigations, so without this reset every clicked
 * nav link would spin forever), and a safety timeout clears it if
 * navigation never happens. Same-page and external links only flash
 * briefly, since no pathname change will follow.
 */
export function PendingLink({
  href,
  children,
  className = "",
  style,
  "aria-label": ariaLabel,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  "aria-label"?: string;
}) {
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const [pendingMs, setPendingMs] = useState(10000);
  const [seenPathname, setSeenPathname] = useState(pathname);

  // Navigation finished (or started elsewhere): clear pending.
  if (pathname !== seenPathname) {
    setSeenPathname(pathname);
    setPending(false);
  }

  // Safety net: pending must never stick.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setPending(false), pendingMs);
    return () => clearTimeout(timer);
  }, [pending, pendingMs]);

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (pending) {
      event.preventDefault();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const targetPath = href.split(/[?#]/)[0] || "/";
    const noRouteChange = /^https?:\/\//.test(href) || targetPath === pathname;
    setPendingMs(noRouteChange ? 600 : 10000);
    setPending(true);
  }

  return (
    <Link
      href={href}
      onClick={handleClick}
      aria-busy={pending}
      aria-label={ariaLabel}
      style={style}
      className={`inline-flex items-center justify-center gap-2 ${pending ? "cursor-wait opacity-60" : ""} ${className}`}
    >
      {pending ? <PendingContent pendingText="অপেক্ষা করুন…" /> : children}
    </Link>
  );
}
