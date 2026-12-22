import { ProfileButton } from "@/components/layout/ProfileButton";
import { PendingLink } from "@/components/ui/PendingButton";
import { SafeNoticeBanner } from "@/components/ui/SafeNoticeBanner";
import { StatusState } from "@/components/ui/StatusState";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { fetchActiveCampaign } from "@/lib/admin/phase2.server";
import { getSessionUser } from "@/lib/user-account.server";

// Campaign banner + feature mode come from the database/env at request
// time; without this the homepage is static at build and a newly
// activated campaign never appears until the next deploy.
export const dynamic = "force-dynamic";

const MODULES = [
  {
    title: "ফজরকিট (FajrKit)",
    detail: "মসজিদের পোস্টার ও প্রিন্টযোগ্য ৪০ দিনের হাজিরা শিট — ব্রাউজারেই তৈরি হয়।",
    href: "/fajrkit",
  },
  {
    title: "৪০ দিনের ফজর অঙ্গীকার",
    detail: "নাম-পরিচয় ছাড়াই নিরাপদ লেবেলে অঙ্গীকার ও সিরিয়ালসহ শেয়ারযোগ্য কার্ড।",
    href: "/pledge",
  },
  {
    title: "আজকের ফজর চেক-ইন",
    detail: "ব্যক্তিগত র‍্যাংকিং নয়—জেলা ভিত্তিক সম্মিলিত স্ব-প্রতিবেদিত অংশগ্রহণ।",
    href: "/checkin",
  },
  {
    title: "যাচাইকৃত মসজিদ তালিকা",
    detail: "ক্যাম্পেইন চলমান মসজিদ খুঁজুন, অথবা আপনার মসজিদ যাচাইয়ের জন্য জমা দিন।",
    href: "/mosques",
  },
] as const;

export default async function HomePage() {
  const mode = getFeatureMode();
  const [campaign, sessionUser] = await Promise.all([fetchActiveCampaign(), getSessionUser()]);
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs sm:p-8">
        <p className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">
          MVP • বাংলা-প্রথম কমিউনিটি প্ল্যাটফর্ম
        </p>
        <h1 className="mt-3 text-2xl font-bold leading-snug text-slate-950 sm:text-3xl">
          নিরাপদ ও নিয়মিত ফজরের নামাজের অভ্যাস গড়ে তুলি একসাথে
        </h1>
        <p className="mt-3 text-base leading-[1.7] text-slate-700">
          রিজালুল ফজর (Rijalul Fajr) একটি বাংলা-প্রথম, মোবাইল-বান্ধব, অরাজনৈতিক ও গোপনীয়তা-সচেতন
          কমিউনিটি প্ল্যাটফর্ম—যা মসজিদ, অভিভাবক, আয়োজক, শিশু-কিশোর ও তরুণদের নিয়মিত ফজরের নামাজে উৎসাহিত
          করতে তৈরি হচ্ছে।
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <PendingLink
            href="/safety"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-emerald-900"
          >
            নিরাপত্তা নির্দেশনা পড়ুন
          </PendingLink>
          <PendingLink
            href="/fajrkit"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 no-underline transition-colors hover:bg-slate-50"
          >
            পোস্টার বানান
          </PendingLink>
          <ProfileButton loggedIn={Boolean(sessionUser)} variant="hero" />
        </div>
      </section>

      {campaign ? (
        <section
          aria-label="চলমান ক্যাম্পেইন"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6"
        >
          <p className="text-xs font-semibold text-emerald-900">চলমান ক্যাম্পেইন</p>
          <h2 className="mt-1 text-xl font-bold text-slate-950">{campaign.title}</h2>
          {campaign.announcement ? (
            <p className="mt-2 leading-[1.7] text-slate-700">{campaign.announcement}</p>
          ) : null}
          {campaign.start_date || campaign.end_date ? (
            <p className="mt-2 text-sm text-slate-600">
              {campaign.start_date ?? ""} {campaign.end_date ? `— ${campaign.end_date}` : ""}
            </p>
          ) : null}
          <PendingLink
            href="/pledge"
            className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white no-underline hover:bg-emerald-900"
          >
            অঙ্গীকার করুন
          </PendingLink>
        </section>
      ) : null}

      <SafeNoticeBanner />

      <section id="project-status" aria-labelledby="project-status-heading" className="space-y-4">
        <h2 id="project-status-heading" className="text-lg font-bold text-slate-950 sm:text-xl">
          বর্তমান বাস্তবায়ন অবস্থা
        </h2>

        {mode === "demo" ? (
          <StatusState
            variant="empty"
            title="ডাটাবেজ এখনো সংযুক্ত হয়নি — ডেমো মোডে চলছে"
            description="FajrKit, অঙ্গীকার, চেক-ইন ও মসজিদ তালিকার MVP তৈরি। Supabase যুক্ত না হওয়া পর্যন্ত অঙ্গীকার ও চেক-ইন স্পষ্টভাবে চিহ্নিত ডেমো মোডে চলবে—কোনো কাল্পনিক সংখ্যা বাস্তব বলে দেখানো হয় না।"
          />
        ) : (
          <StatusState
            variant="empty"
            title="ডাটাবেজ সংযুক্ত — অঙ্গীকার, চেক-ইন ও মসজিদ জমা চালু আছে"
            description="অঙ্গীকারে আসল সিরিয়াল নম্বর দেওয়া হয়, চেক-ইন জেলা অনুযায়ী সম্মিলিতভাবে সংরক্ষিত হয়, আর মসজিদের তথ্য যাচাইয়ের পর তালিকায় প্রকাশিত হয়। কোনো কাল্পনিক সংখ্যা বাস্তব বলে দেখানো হয় না।"
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {MODULES.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-[1.7] text-slate-600">{item.detail}</p>
              <PendingLink
                href={item.href}
                className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 no-underline hover:text-emerald-900"
              >
                ব্যবহার করুন →
              </PendingLink>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
