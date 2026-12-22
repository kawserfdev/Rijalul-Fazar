import { DhakaClockChip, NotificationBell } from "@/components/layout/HeaderWidgets";
import { ProfileButton } from "@/components/layout/ProfileButton";
import { Icon } from "@/components/ui/Icon";
import { PendingLink } from "@/components/ui/PendingButton";

// Second nav row, exactly as the Stitch HTML header.
const NAV = [
  { href: "/", label: "হোম", icon: "home" },
  { href: "/checkin", label: "লাইভ ফজর ম্যাপ", icon: "map" },
  { href: "/pledge", label: "৪০ দিনের প্রতিজ্ঞা", icon: "event_available" },
  { href: "/wall", label: "কমিউনিটি দেয়াল", icon: "groups" },
  { href: "/mosques", label: "মসজিদ তালিকা", icon: "mosque" },
  { href: "/fajrkit", label: "ফজরকিট", icon: "campaign" },
  { href: "/wake-up", label: "ওয়েক-আপ চেইন", icon: "alarm" },
  { href: "/safety", label: "অভিভাবক সহায়িকা", icon: "shield_person" },
  { href: "/mosque-admin", label: "ড্যাশবোর্ড", icon: "dashboard" },
] as const;

const BOTTOM_NAV = [
  { href: "/", label: "হোম", icon: "home" },
  { href: "/checkin", label: "ম্যাপ", icon: "map" },
  { href: "/pledge", label: "অঙ্গীকার", icon: "event_available" },
  { href: "/mosques", label: "মসজিদ", icon: "mosque" },
  { href: "/my", label: "আমার", icon: "person" },
] as const;

export function AppHeader({ loggedIn = false }: { loggedIn?: boolean }) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border-sage bg-white">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:bg-emerald-deep focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          মূল বিষয়বস্তুতে যান
        </a>
        <div className="mx-auto max-w-[1440px] px-4 lg:px-6">
          {/* Top utility bar */}
          <div className="flex items-center justify-between gap-3 border-b border-border-sage py-3">
            <PendingLink href="/" className="shrink-0 !justify-start gap-2 no-underline">
              <span className="flex h-10 w-10 items-center justify-center rounded-md bg-emerald-deep text-white">
                <Icon name="mosque" size={22} />
              </span>
              <span>
                <span className="block font-headline text-headline-md leading-none text-emerald-deep">
                  রিজালুল ফজর
                </span>
                <span className="block font-title text-label-sm tracking-wide text-text-muted">
                  RIJALUL FAJR
                </span>
              </span>
            </PendingLink>

            <form action="/mosques" className="mx-4 hidden max-w-md flex-1 items-center lg:flex">
              <label className="relative w-full">
                <span className="sr-only">খুঁজুন</span>
                <Icon
                  name="search"
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
                />
                <input
                  type="search"
                  name="q"
                  placeholder="মসজিদ, জেলা বা ফজরকিট খুঁজুন..."
                  className="min-h-10 w-full rounded-md border border-border-sage bg-sage pr-3 pl-10 font-body text-body-md text-ink focus:border-emerald-deep focus:ring-1 focus:ring-emerald-deep focus:outline-none"
                />
              </label>
            </form>

            <div className="flex items-center gap-2">
              <DhakaClockChip />
              <NotificationBell />
              <ProfileButton loggedIn={loggedIn} />
            </div>
          </div>

          {/* Primary navigation, second row */}
          <nav
            aria-label="প্রধান নেভিগেশন"
            className="hidden items-center gap-1 overflow-x-auto py-2 md:flex"
          >
            {NAV.map((item, index) => (
              <PendingLink
                key={item.href}
                href={item.href}
                className={`shrink-0 gap-1 rounded-md px-3 py-1 font-label text-label-sm no-underline ${
                  index === 0 ? "bg-emerald-deep text-white" : "text-ink hover:bg-sage"
                }`}
              >
                <Icon name={item.icon} size={16} />
                {item.label}
              </PendingLink>
            ))}
          </nav>
        </div>
      </header>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border-sage bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {BOTTOM_NAV.map((item) => (
          <PendingLink
            key={item.href}
            href={item.href}
            className="min-h-14 flex-col gap-0.5 py-2 font-label text-label-sm text-ink no-underline hover:text-emerald-deep"
          >
            <Icon name={item.icon} size={22} className="text-emerald-deep" />
            {item.label}
          </PendingLink>
        ))}
      </nav>
    </>
  );
}
