import Link from "next/link";

export type StatusVariant = "loading" | "empty" | "error" | "success";

export interface StatusStateProps {
  variant: StatusVariant;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

const VARIANT_STYLES: Record<
  StatusVariant,
  { container: string; badge: string; badgeText: string; label: string }
> = {
  loading: {
    container: "border-slate-200 bg-white text-slate-900",
    badge: "bg-slate-100 text-slate-700",
    badgeText: "লোড হচ্ছে",
    label: "অপেক্ষা করুন",
  },
  empty: {
    container: "border-slate-200 bg-slate-50 text-slate-900",
    badge: "bg-slate-200 text-slate-800",
    badgeText: "তথ্য নেই",
    label: "খালি অবস্থা",
  },
  error: {
    container: "border-rose-200 bg-rose-50 text-rose-950",
    badge: "bg-rose-200 text-rose-950",
    badgeText: "ত্রুটি",
    label: "সমস্যা হয়েছে",
  },
  success: {
    container: "border-emerald-200 bg-emerald-50 text-emerald-950",
    badge: "bg-emerald-200 text-emerald-950",
    badgeText: "সফল",
    label: "সম্পন্ন হয়েছে",
  },
};

export function StatusState({
  variant,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
}: StatusStateProps) {
  const styles = VARIANT_STYLES[variant];
  const isError = variant === "error";
  const isLoading = variant === "loading";

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      aria-busy={isLoading}
      data-status-variant={variant}
      className={`rounded-2xl border p-5 sm:p-6 ${styles.container}`}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${styles.badge}`}
          >
            {styles.badgeText}
          </span>
          {isLoading ? (
            <span
              aria-hidden="true"
              className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-emerald-700 border-t-transparent"
            />
          ) : null}
        </div>

        <h2 className="text-base font-bold sm:text-lg">{title}</h2>
        <p className="text-sm leading-[1.7] opacity-90 sm:text-base">{description}</p>

        {actionLabel && onAction ? (
          <div className="pt-1">
            <button
              type="button"
              onClick={onAction}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-900"
            >
              {actionLabel}
            </button>
          </div>
        ) : null}

        {actionLabel && !onAction && actionHref ? (
          <div className="pt-1">
            <Link
              href={actionHref}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-emerald-900"
            >
              {actionLabel}
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
