import { ProfileButton } from "@/components/layout/ProfileButton";
import { PendingLink } from "@/components/ui/PendingButton";

const NAV = [
  { href: "/", label: "হোম" },
  { href: "/pledge", label: "অঙ্গীকার" },
  { href: "/checkin", label: "চেক-ইন" },
  { href: "/wall", label: "দেয়াল" },
  { href: "/mosques", label: "মসজিদ" },
  { href: "/fajrkit", label: "FajrKit" },
  { href: "/wake-up", label: "জাগরণ" },
  { href: "/safety", label: "নিরাপত্তা" },
  { href: "/sponsors", label: "পৃষ্ঠপোষক" },
  { href: "/my", label: "আমার" },
] as const;

export function AppHeader({ loggedIn = false }: { loggedIn?: boolean }) {
  return (
    <header className="border-b border-border-sage bg-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-button focus:bg-emerald-deep focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        মূল বিষয়বস্তুতে যান
      </a>

      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-3 sm:px-6">
        <PendingLink
          href="/"
          className="inline-flex min-h-11 items-center gap-2.5 rounded-button px-1 text-emerald-deep no-underline"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-button bg-emerald-deep text-lg font-bold text-white"
          >
            ফ
          </span>
          <span className="flex flex-col leading-snug">
            <span className="text-lg font-bold">রিজালুল ফজর</span>
            <span className="text-xs font-medium tracking-wide text-text-muted">
              RIJALUL FAJR · ফজরের আলোয় জাগুক বাংলাদেশ
            </span>
          </span>
        </PendingLink>

        <ProfileButton loggedIn={loggedIn} />
      </div>

      <nav
        aria-label="প্রধান নেভিগেশন"
        className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-1 px-4 py-2 sm:px-6"
      >
        {NAV.map((item) => (
          <PendingLink
            key={item.href}
            href={item.href}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3.5 py-2 text-sm font-medium text-ink no-underline transition-colors hover:bg-sage hover:text-emerald-deep"
          >
            {item.label}
          </PendingLink>
        ))}
      </nav>
    </header>
  );
}
