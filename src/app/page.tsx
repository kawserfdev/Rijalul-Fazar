import Image from "next/image";
import { BangladeshTileMap } from "@/components/home/BangladeshTileMap";
import { FajrCountdown } from "@/components/home/FajrCountdown";
import { PendingLink } from "@/components/ui/PendingButton";
import { fetchActiveCampaign } from "@/lib/admin/phase2.server";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { fetchHomeStats } from "@/lib/home-stats.server";
import { toBanglaDigits } from "@/lib/prayer-time";

// Campaign banner + real stats come from the database at request time.
export const dynamic = "force-dynamic";

type IconKind =
  | "map"
  | "calendar"
  | "people"
  | "mosque"
  | "megaphone"
  | "bell"
  | "qr"
  | "shield"
  | "chart"
  | "trophy";

function CardIcon({ kind, color }: { kind: IconKind; color: string }) {
  const common = {
    width: 44,
    height: 44,
    viewBox: "0 0 48 48",
    fill: color,
    "aria-hidden": true,
  } as const;
  switch (kind) {
    case "map":
      return (
        <svg {...common}>
          <path d="M24 4a12 12 0 0 1 12 12c0 9-12 24-12 24S12 25 12 16A12 12 0 0 1 24 4zm0 16a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z" />
          <path d="M6 40l10-3 8 3 10-3 8 3v5l-8-3-10 3-8-3-10 3z" opacity=".55" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...common}>
          <rect
            x="6"
            y="9"
            width="36"
            height="33"
            rx="5"
            fill="none"
            stroke={color}
            strokeWidth="3.5"
          />
          <path d="M6 18h36" stroke={color} strokeWidth="3.5" />
          <path d="M15 5v8M33 5v8" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
          <text x="24" y="37" textAnchor="middle" fontSize="15" fontWeight="700" fill={color}>
            40
          </text>
        </svg>
      );
    case "people":
      return (
        <svg {...common}>
          <circle cx="24" cy="15" r="7" />
          <circle cx="10" cy="19" r="5.5" />
          <circle cx="38" cy="19" r="5.5" />
          <path d="M13 40c0-7 5-11 11-11s11 4 11 11zM1 40c0-5.5 3.5-9 8-9 1.5 0 3 .4 4.2 1.2C11.4 34 10 36.8 10 40zM47 40c0-5.5-3.5-9-8-9-1.5 0-3 .4-4.2 1.2C36.6 34 38 36.8 38 40z" />
        </svg>
      );
    case "mosque":
      return (
        <svg {...common}>
          <path d="M24 5c1 4 7 6 7 12H17c0-6 6-8 7-12zM13 20h22v4H13zM10 27h28v15H10z" />
          <path d="M6 14h3v28H6zM39 14h3v28h-3zM4.5 10h6l-3-5zM37.5 10h6l-3-5z" />
          <path d="M21 42v-7a3 3 0 0 1 6 0v7z" fill="#fff" />
        </svg>
      );
    case "megaphone":
      return (
        <svg {...common}>
          <path d="M8 20v9l7 1 3 11h6l-3-11 17 6V12L21 18H15z" />
          <path
            d="M41 18c2 2 2 9 0 12"
            fill="none"
            stroke={color}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "bell":
      return (
        <svg {...common}>
          <path d="M24 5a14 14 0 0 1 14 14c0 9 3 12 5 14H5c2-2 5-5 5-14A14 14 0 0 1 24 5zM19 38a5 5 0 0 0 10 0z" />
        </svg>
      );
    case "qr":
      return (
        <svg {...common} fill="#1c1c1c">
          <path d="M6 6h15v15H6zM27 6h15v15H27zM6 27h15v15H6z" />
          <path d="M10 10h7v7h-7zM31 10h7v7h-7zM10 31h7v7h-7z" fill="#fff" />
          <path d="M27 27h6v6h-6zM36 30h6v6h-6zM30 38h6v4h-6zM39 39h3v3h-3z" />
        </svg>
      );
    case "shield":
      return (
        <svg {...common}>
          <path d="M24 3l16 6v13c0 11-7 19-16 23C15 41 8 33 8 22V9z" />
          <path
            d="M24 33s-8-4.6-8-10a4.6 4.6 0 0 1 8-3.2A4.6 4.6 0 0 1 32 23c0 5.4-8 10-8 10z"
            fill="#fff"
          />
        </svg>
      );
    case "chart":
      return (
        <svg {...common}>
          <rect x="6" y="7" width="36" height="27" rx="4" />
          <path
            d="M15 28v-8M24 28V15M33 28v-11"
            stroke="#fff"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path d="M18 42h12l-2-5h-8z" />
        </svg>
      );
    case "trophy":
      return (
        <svg {...common}>
          <path d="M14 5h20v8a10 10 0 0 1-20 0zM14 8H7a7 7 0 0 0 8 8M34 8h7a7 7 0 0 1-8 8M21 22h6v7h4v6H17v-6h4zM14 40h20v4H14z" />
        </svg>
      );
  }
}

const CARDS: {
  title: string;
  detail: string;
  href: string;
  icon: IconKind;
  bg: string;
  border: string;
  color: string;
  arrowBg: string;
}[] = [
  {
    title: "ফজর ম্যাপ",
    detail: "সারা বাংলাদেশে ফজরের অংশগ্রহণ দেখুন",
    href: "/checkin",
    icon: "map",
    bg: "#e3f0fd",
    border: "#b9d6f7",
    color: "#1d6fd1",
    arrowBg: "#7db3ec",
  },
  {
    title: "৪০ দিনের অঙ্গীকার",
    detail: "টানা ৪০ দিন ফজরের অঙ্গীকার করুন",
    href: "/pledge",
    icon: "calendar",
    bg: "#e4f7e8",
    border: "#b5e3c0",
    color: "#159947",
    arrowBg: "#3ecf6e",
  },
  {
    title: "কমিউনিটি ওয়াল",
    detail: "সুন্দর সমাজের অংশ হন",
    href: "/wall",
    icon: "people",
    bg: "#fdeedd",
    border: "#f6d3ab",
    color: "#f59e0b",
    arrowBg: "#f6b352",
  },
  {
    title: "মসজিদ খুঁজুন",
    detail: "আপনার এলাকার মসজিদ খুঁজে নিন",
    href: "/mosques",
    icon: "mosque",
    bg: "#ece7fb",
    border: "#cfc2f2",
    color: "#6d4fc2",
    arrowBg: "#9a7fe0",
  },
  {
    title: "ফজর কিট",
    detail: "প্রচার ও ব্যবস্থাপনার সহায়ক উপকরণ",
    href: "/fajrkit",
    icon: "megaphone",
    bg: "#e4f7e8",
    border: "#b5e3c0",
    color: "#159947",
    arrowBg: "#3ecf6e",
  },
  {
    title: "ওয়েক-আপ চেইন",
    detail: "একসাথে জাগুন, ফজরের জন্য",
    href: "/wake-up",
    icon: "bell",
    bg: "#fdf3d7",
    border: "#f3df9e",
    color: "#e8a90c",
    arrowBg: "#f2c94c",
  },
  {
    title: "QR উপস্থিতি",
    detail: "মসজিদে উপস্থিতি নিবন্ধন করুন",
    href: "/checkin",
    icon: "qr",
    bg: "#e3f0fd",
    border: "#b9d6f7",
    color: "#1c1c1c",
    arrowBg: "#7db3ec",
  },
  {
    title: "অভিভাবক নির্দেশিকা",
    detail: "শিশুর নিরাপত্তায় আমাদের অঙ্গীকার",
    href: "/safety",
    icon: "shield",
    bg: "#e4f7e8",
    border: "#b5e3c0",
    color: "#159947",
    arrowBg: "#3ecf6e",
  },
  {
    title: "সংগঠক ড্যাশবোর্ড",
    detail: "কমিউনিটি পরিচালনা করুন সহজে",
    href: "/mosque-admin",
    icon: "chart",
    bg: "#ece7fb",
    border: "#cfc2f2",
    color: "#6d4fc2",
    arrowBg: "#9a7fe0",
  },
  {
    title: "স্পন্সর বোর্ড",
    detail: "আমাদের সহযোগী সঙ্গীদের জানুন",
    href: "/sponsors",
    icon: "trophy",
    bg: "#e4f7e8",
    border: "#b5e3c0",
    color: "#e8a90c",
    arrowBg: "#3ecf6e",
  },
];

export default async function HomePage() {
  const mode = getFeatureMode();
  const [campaign, stats] = await Promise.all([fetchActiveCampaign(), fetchHomeStats()]);
  const todayDisplay =
    stats.todaySuppressed && stats.todayCheckins === 0
      ? "১–৪"
      : `${toBanglaDigits(stats.todayCheckins.toLocaleString("en-IN"))}${stats.todaySuppressed ? "+" : ""}`;

  return (
    <div className="relative left-1/2 w-screen max-w-[1440px] -translate-x-1/2 bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <Image
          src="/images/hero-mosque.jpg"
          alt="ভোরের আলোয় মসজিদ"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-white/55 via-white/10 to-transparent"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-[1280px] gap-6 px-4 py-10 sm:px-8 lg:grid-cols-[1fr_460px] lg:py-14">
          <div className="flex flex-col items-start justify-center lg:pl-[18%]">
            <h1 className="text-4xl font-bold leading-tight text-ink sm:text-5xl">
              ফজরের আলোয়
              <br />
              <span className="text-emerald-deep">জাগুক বাংলাদেশ</span>
            </h1>
            <p className="mt-4 max-w-md text-lg leading-[1.7] text-ink">
              রিজালুল ফজর – একসাথে গড়ি ফজরের অভ্যাস,
              <br />
              গড়ে তুলি সুন্দর সমাজ।
            </p>
            <PendingLink
              href="/pledge"
              className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald-deep px-7 py-3 text-base font-bold text-white no-underline shadow-card hover:bg-emerald-hover"
            >
              ▶ চলুন, শুরু করি →
            </PendingLink>
          </div>

          <div className="rounded-2xl bg-white/95 p-5 shadow-card">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <span aria-hidden="true" className="text-emerald-deep">
                📍
              </span>
              বাংলাদেশে ফজরের অংশগ্রহণ
            </h2>
            <div className="mt-3 flex items-start gap-4">
              <BangladeshTileMap districtCounts={stats.districtCounts} />
              <div className="min-w-[150px] rounded-xl border border-border-sage bg-white p-3">
                <p className="text-center text-sm font-semibold leading-snug text-ink">
                  আজকের সারাংশ
                  <br />
                  (স্ব-প্রতিবেদিত)
                </p>
                <p className="mt-1 text-center text-3xl font-bold text-emerald-deep">
                  {todayDisplay}
                </p>
                <p className="text-center text-xs text-text-muted">জেলা/উপজেলা জুড়ে</p>
                <ul className="mt-3 space-y-1.5 text-sm text-ink">
                  <li className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#159947]" aria-hidden="true" />৫ বা
                    বেশি
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#a7e8a0]" aria-hidden="true" />
                    ১–৪ (প্রকাশ নয়)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-[#dbe7dd]" aria-hidden="true" />০
                  </li>
                </ul>
              </div>
            </div>
            <PendingLink
              href="/checkin"
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-sage px-4 py-2 text-sm font-semibold text-ink no-underline hover:bg-[#e2f0e6]"
            >
              সম্পূর্ণ মানচিত্র দেখুন →
            </PendingLink>
          </div>
        </div>
      </section>

      {campaign ? (
        <section aria-label="চলমান ক্যাম্পেইন" className="border-y border-gold bg-cream">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-8">
            <span className="rounded-full bg-gold px-3 py-0.5 text-xs font-bold text-ink">
              চলমান ক্যাম্পেইন
            </span>
            <p className="font-bold text-emerald-deep">{campaign.title}</p>
            {campaign.start_date || campaign.end_date ? (
              <p className="text-sm text-text-muted">
                {campaign.start_date ?? ""} {campaign.end_date ? `— ${campaign.end_date}` : ""}
              </p>
            ) : null}
            <PendingLink
              href="/pledge"
              className="inline-flex min-h-11 items-center font-semibold text-emerald-hover no-underline hover:text-emerald-deep"
            >
              অঙ্গীকার করুন →
            </PendingLink>
          </div>
        </section>
      ) : null}

      {/* Initiatives */}
      <section
        aria-labelledby="initiatives-heading"
        className="mx-auto max-w-[1280px] px-4 py-8 sm:px-8"
      >
        <div className="flex items-center gap-4">
          <span className="h-px flex-1 bg-emerald-deep/40" aria-hidden="true" />
          <h2 id="initiatives-heading" className="text-2xl font-bold text-ink">
            আমাদের প্রধান উদ্যোগসমূহ
          </h2>
          <span className="h-px flex-1 bg-emerald-deep/40" aria-hidden="true" />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CARDS.map((card) => (
            <PendingLink
              key={card.title}
              href={card.href}
              className="group relative !flex flex-col !items-start !justify-start rounded-2xl border p-5 no-underline shadow-sm transition hover:shadow-card"
              // inline pastel colours from the reference design
              style={{ backgroundColor: card.bg, borderColor: card.border }}
            >
              <CardIcon kind={card.icon} color={card.color} />
              <h3 className="mt-3 text-lg font-bold text-ink">{card.title}</h3>
              <p className="mt-1 pr-8 text-sm leading-[1.6] text-ink/75">{card.detail}</p>
              <span
                aria-hidden="true"
                className="absolute bottom-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: card.arrowBg }}
              >
                →
              </span>
            </PendingLink>
          ))}
        </div>
      </section>

      {/* Bottom row */}
      <section className="mx-auto grid max-w-[1280px] gap-4 px-4 pb-10 sm:px-8 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#b9d6f7] bg-[#eef5fe] p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <span aria-hidden="true">🕌</span> আজকের ফজরের সময়
          </h2>
          <p className="mt-1 text-sm text-text-muted">📍 ঢাকা, বাংলাদেশ</p>
          <div className="mt-4">
            <FajrCountdown />
          </div>
          <p className="mt-2 text-xs leading-[1.6] text-text-muted">
            সূর্যের অবস্থান থেকে হিসাব করা আনুমানিক সময়; জামাতের সময় নিজের মসজিদ থেকে নিশ্চিত করুন।
          </p>
          <PendingLink
            href="/mosques"
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-emerald-deep px-5 py-2.5 font-bold text-white no-underline hover:bg-emerald-hover"
          >
            🔔 নামাজের জন্য প্রস্তুত হোন
          </PendingLink>
        </div>

        <figure className="relative overflow-hidden rounded-2xl bg-emerald-deep p-6 text-center text-white">
          <Image
            src="/images/hero-mosque.jpg"
            alt=""
            fill
            sizes="(max-width: 1024px) 100vw, 33vw"
            className="object-cover opacity-35"
          />
          <div className="relative flex h-full flex-col items-center justify-center">
            <span aria-hidden="true" className="text-4xl leading-none text-gold-highlight">
              “
            </span>
            <blockquote className="mt-1 text-xl font-bold leading-[1.7]">
              ফজর হলো বরকত,
              <br />
              ফজর হলো সফলতার শুরু।
            </blockquote>
            <figcaption className="mt-2 text-sm text-white/85">
              — আসুন, ফজরের পথে এগিয়ে যাই...
            </figcaption>
          </div>
        </figure>

        <div className="rounded-2xl border border-border-sage bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <span aria-hidden="true" className="text-emerald-deep">
              📊
            </span>{" "}
            কমিউনিটি পরিসংখ্যান (আজকের)
          </h2>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div>
              <p aria-hidden="true" className="text-2xl">
                👥
              </p>
              <p className="text-xs text-text-muted">সামাজিক অংশগ্রহণ</p>
              <p className="text-2xl font-bold text-emerald-deep">{todayDisplay}</p>
            </div>
            <div>
              <p aria-hidden="true" className="text-2xl">
                🕌
              </p>
              <p className="text-xs text-text-muted">সক্রিয় মসজিদ</p>
              <p className="text-2xl font-bold text-emerald-deep">
                {toBanglaDigits(stats.activeMosques)}
              </p>
            </div>
            <div>
              <p aria-hidden="true" className="text-2xl">
                🛡️
              </p>
              <p className="text-xs text-text-muted">অঙ্গীকার</p>
              <p className="text-2xl font-bold text-emerald-deep">
                {toBanglaDigits(stats.totalPledges)}
              </p>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-text-muted">
            {mode === "demo"
              ? "ডেমো মোড — ডাটাবেজ সংযুক্ত নয়, তাই হিসাব শূন্য দেখাচ্ছে।"
              : "আসল হিসাব; ছোট সংখ্যা গোপনীয়তার জন্য প্রকাশ করা হয় না।"}
          </p>
          <p className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-sage px-3 py-2 text-sm font-semibold text-emerald-deep">
            🛡️ গোপনীয়তা আমাদের অগ্রাধিকার
          </p>
        </div>
      </section>
    </div>
  );
}
