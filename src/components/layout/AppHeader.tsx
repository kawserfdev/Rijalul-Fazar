import Link from "next/link";

export function AppHeader() {
  return (
    <header className="border-b border-emerald-100 bg-white/95 backdrop-blur">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-emerald-800 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-md"
      >
        মূল বিষয়বস্তুতে যান
      </a>

      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-emerald-900 no-underline hover:text-emerald-700"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-base font-bold text-white"
          >
            ফ
          </span>
          <span className="flex flex-col leading-snug">
            <span className="text-lg font-bold tracking-tight">রিজালুল ফজর</span>
            <span className="text-xs font-medium text-slate-600">Rijalul Fajr</span>
          </span>
        </Link>

        <nav aria-label="প্রধান নেভিগেশন" className="flex flex-wrap items-center gap-1 sm:gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-900"
          >
            হোম
          </Link>
          <a
            href="#safety-guidance"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-900"
          >
            নিরাপত্তা
          </a>
          <a
            href="#project-status"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-900"
          >
            অগ্রগতি
          </a>
        </nav>
      </div>
    </header>
  );
}
