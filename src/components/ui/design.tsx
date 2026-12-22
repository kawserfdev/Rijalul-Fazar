import type { ReactNode } from "react";

/**
 * Shared design-foundation pieces (Phase 0). Every module builds on
 * these so the whole site feels like one warm, human place — deep
 * emerald, warm gold, sage and cream, generous white space.
 * Buttons themselves still come from PendingButton.tsx (loading rule);
 * `buttonClass` only supplies the look.
 */

export type ButtonVariant = "primary" | "gold" | "secondary" | "quiet";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  // Deep emerald — the main action, like the mosque door opening.
  primary: "bg-emerald-deep text-white hover:bg-emerald-hover",
  // Warm gold with dark ink — milestones and login, a small celebration.
  gold: "bg-gold text-ink hover:bg-gold-highlight",
  secondary: "border border-border-sage bg-white text-emerald-deep hover:bg-sage",
  quiet: "text-emerald-deep hover:bg-sage",
};

export function buttonClass(variant: ButtonVariant = "primary", extra = ""): string {
  return `inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-button px-5 py-2.5 text-sm font-semibold no-underline transition-colors ${BUTTON_VARIANTS[variant]} ${extra}`.trim();
}

/** White card resting on the sage ground, soft emerald-tinted shadow. */
export function Card({
  children,
  tone = "white",
  className = "",
}: {
  children: ReactNode;
  tone?: "white" | "cream" | "sage";
  className?: string;
}) {
  const toneClass = tone === "cream" ? "bg-cream" : tone === "sage" ? "bg-sage" : "bg-white";
  return (
    <section
      className={`rounded-card border border-border-sage ${toneClass} p-5 shadow-card sm:p-6 ${className}`.trim()}
    >
      {children}
    </section>
  );
}

export type BadgeKind = "verified" | "pending" | "unverified" | "gold" | "warning";

const BADGES: Record<BadgeKind, { label: string; className: string }> = {
  verified: {
    label: "যাচাইকৃত",
    className: "border-verified-border bg-verified-bg text-emerald-deep",
  },
  pending: {
    label: "মূল্যায়নাধীন",
    className: "border-pending-border bg-pending-bg text-pending-ink",
  },
  unverified: {
    label: "অযাচাইকৃত",
    className: "border-unverified-border bg-unverified-bg text-unverified-ink",
  },
  gold: { label: "মাশাআল্লাহ", className: "border-gold bg-cream text-ink" },
  warning: {
    label: "সতর্কতা",
    className: "border-warning-border bg-warning-bg text-warning-ink",
  },
};

/**
 * Status badge — always an icon-less Bangla label with colour, never
 * colour alone. A pending/unverified mosque must never wear the
 * green verified badge.
 */
export function Badge({ kind, children }: { kind: BadgeKind; children?: ReactNode }) {
  const badge = BADGES[kind];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
    >
      {children ?? badge.label}
    </span>
  );
}

/** Section heading with a small warm eyebrow line above it. */
export function SectionHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      {eyebrow ? (
        <p className="text-xs font-semibold tracking-wide text-emerald-hover">{eyebrow}</p>
      ) : null}
      <h2 className="text-xl font-bold leading-snug text-emerald-deep sm:text-2xl">{title}</h2>
      {children ? <div className="text-sm leading-[1.7] text-text-muted">{children}</div> : null}
    </div>
  );
}
