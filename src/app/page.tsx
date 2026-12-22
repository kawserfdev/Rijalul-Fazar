import Image from "next/image";
import { BangladeshVectorMap } from "@/components/map/BangladeshVectorMap";
import { FajrCountdown } from "@/components/home/FajrCountdown";
import { Icon } from "@/components/ui/Icon";
import { PendingLink } from "@/components/ui/PendingButton";
import { fetchActiveCampaign } from "@/lib/admin/phase2.server";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { fetchHomeStats } from "@/lib/home-stats.server";
import { fetchDueAnnouncements } from "@/lib/dashboard-functionality.server";
import { toBanglaDigits } from "@/lib/prayer-time";

// Campaign banner + real stats come from the database at request time.
export const dynamic = "force-dynamic";

const CARDS: {
  title: string;
  detail: string;
  href: string;
  icon: string;
  bg: string;
  border: string;
  color: string;
  arrowBg: string;
}[] = [
  {
    title: "ফজর ম্যাপ",
    detail: "সারা বাংলাদেশে ফজরের অংশগ্রহণ দেখুন",
    href: "/checkin",
    icon: "location_on",
    bg: "#e3f0fd",
    border: "#b9d6f7",
    color: "#1d6fd1",
    arrowBg: "#7db3ec",
  },
  {
    title: "৪০ দিনের অঙ্গীকার",
    detail: "টানা ৪০ দিন ফজরের অঙ্গীকার করুন",
    href: "/pledge",
    icon: "event_available",
    bg: "#e4f7e8",
    border: "#b5e3c0",
    color: "#159947",
    arrowBg: "#3ecf6e",
  },
  {
    title: "কমিউনিটি ওয়াল",
    detail: "সুন্দর সমাজের অংশ হন",
    href: "/wall",
    icon: "groups",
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
    icon: "campaign",
    bg: "#e4f7e8",
    border: "#b5e3c0",
    color: "#159947",
    arrowBg: "#3ecf6e",
  },
  {
    title: "ওয়েক-আপ চেইন",
    detail: "একসাথে জাগুন, ফজরের জন্য",
    href: "/wake-up",
    icon: "notifications_active",
    bg: "#fdf3d7",
    border: "#f3df9e",
    color: "#e8a90c",
    arrowBg: "#f2c94c",
  },
  {
    title: "QR উপস্থিতি",
    detail: "মসজিদে উপস্থিতি নিবন্ধন করুন",
    href: "/checkin",
    icon: "qr_code_scanner",
    bg: "#e3f0fd",
    border: "#b9d6f7",
    color: "#1c1c1c",
    arrowBg: "#7db3ec",
  },
  {
    title: "অভিভাবক নির্দেশিকা",
    detail: "শিশুর নিরাপত্তায় আমাদের অঙ্গীকার",
    href: "/safety",
    icon: "shield_person",
    bg: "#e4f7e8",
    border: "#b5e3c0",
    color: "#159947",
    arrowBg: "#3ecf6e",
  },
  {
    title: "সংগঠক ড্যাশবোর্ড",
    detail: "কমিউনিটি পরিচালনা করুন সহজে",
    href: "/mosque-admin",
    icon: "monitoring",
    bg: "#ece7fb",
    border: "#cfc2f2",
    color: "#6d4fc2",
    arrowBg: "#9a7fe0",
  },
  {
    title: "স্পন্সর বোর্ড",
    detail: "আমাদের সহযোগী সঙ্গীদের জানুন",
    href: "/sponsors",
    icon: "workspace_premium",
    bg: "#e4f7e8",
    border: "#b5e3c0",
    color: "#e8a90c",
    arrowBg: "#3ecf6e",
  },
];

export default async function HomePage() {
  const mode = getFeatureMode();
  const [campaign, stats, announcements] = await Promise.all([
    fetchActiveCampaign(),
    fetchHomeStats(),
    fetchDueAnnouncements(),
  ]);
  const todayDisplay =
    stats.todaySuppressed && stats.todayCheckins === 0
      ? "১–৪"
      : `${toBanglaDigits(stats.todayCheckins.toLocaleString("en-IN"))}${stats.todaySuppressed ? "+" : ""}`;

  return (
    <div className="relative left-1/2 w-screen max-w-[1440px] -translate-x-1/2 bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <Image
          src="/hero-mosque.jpg"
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
              <Icon name="play_arrow" size={20} filled /> চলুন, শুরু করি{" "}
              <Icon name="arrow_forward" size={20} />
            </PendingLink>
          </div>

          <div className="rounded-2xl bg-white/95 p-5 shadow-card">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <Icon name="location_on" size={22} className="text-emerald-deep" filled />
              বাংলাদেশে ফজরের অংশগ্রহণ
            </h2>
            <div className="mt-3 flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <BangladeshVectorMap districtCounts={stats.districtCounts} compact />
              </div>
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
              </div>
            </div>
            <PendingLink
              href="/checkin"
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-sage px-4 py-2 text-sm font-semibold text-ink no-underline hover:bg-[#e2f0e6]"
            >
              সম্পূর্ণ মানচিত্র দেখুন <Icon name="arrow_forward" size={18} />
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
              অঙ্গীকার করুন <Icon name="arrow_forward" size={18} />
            </PendingLink>
          </div>
        </section>
      ) : null}

      {announcements.length > 0 ? (
        <section aria-label="ঘোষণা" className="border-b border-border-sage bg-sage">
          <div className="mx-auto max-w-[1280px] space-y-2 px-4 py-4 sm:px-8">
            {announcements.map((announcement) => (
              <div key={announcement.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-deep px-3 py-0.5 text-xs font-bold text-white">
                  <Icon name="campaign" size={14} />
                  ঘোষণা
                </span>
                <p className="font-bold text-emerald-deep">{announcement.title}</p>
                <p className="text-sm leading-[1.7] text-ink">{announcement.body}</p>
              </div>
            ))}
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
              <span style={{ color: card.color }}>
                <Icon name={card.icon} size={44} filled />
              </span>
              <h3 className="mt-3 text-lg font-bold text-ink">{card.title}</h3>
              <p className="mt-1 pr-8 text-sm leading-[1.6] text-ink/75">{card.detail}</p>
              <span
                aria-hidden="true"
                className="absolute bottom-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: card.arrowBg }}
              >
                <Icon name="arrow_forward" size={18} />
              </span>
            </PendingLink>
          ))}
        </div>
      </section>

      {/* Bottom row */}
      <section className="mx-auto grid max-w-[1280px] gap-4 px-4 pb-10 sm:px-8 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#b9d6f7] bg-[#eef5fe] p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Icon name="mosque" size={24} className="text-emerald-deep" /> আজকের ফজরের সময়
          </h2>
          <p className="mt-1 flex items-center gap-1 text-sm text-text-muted">
            <Icon name="location_on" size={16} /> ঢাকা, বাংলাদেশ
          </p>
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
            <Icon name="notifications_active" size={20} /> নামাজের জন্য প্রস্তুত হোন
          </PendingLink>
        </div>

        <figure className="relative overflow-hidden rounded-2xl bg-emerald-deep p-6 text-center text-white">
          <Image
            src="/hero-mosque.jpg"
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
            <Icon name="monitoring" size={24} className="text-emerald-deep" />
            কমিউনিটি পরিসংখ্যান (আজকের)
          </h2>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div>
              <Icon name="groups" size={28} className="text-emerald-deep" />
              <p className="text-xs text-text-muted">সামাজিক অংশগ্রহণ</p>
              <p className="text-2xl font-bold text-emerald-deep">{todayDisplay}</p>
            </div>
            <div>
              <Icon name="mosque" size={28} className="text-emerald-deep" />
              <p className="text-xs text-text-muted">সক্রিয় মসজিদ</p>
              <p className="text-2xl font-bold text-emerald-deep">
                {toBanglaDigits(stats.activeMosques)}
              </p>
            </div>
            <div>
              <Icon name="verified_user" size={28} className="text-emerald-deep" />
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
            <Icon name="verified_user" size={18} /> গোপনীয়তা আমাদের অগ্রাধিকার
          </p>
        </div>
      </section>
    </div>
  );
}
