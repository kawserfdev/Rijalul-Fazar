import { ProfileButton } from "@/components/layout/ProfileButton";
import { PendingLink } from "@/components/ui/PendingButton";
import { SafeNoticeBanner } from "@/components/ui/SafeNoticeBanner";
import { StatusState } from "@/components/ui/StatusState";
import { Badge, buttonClass, Card, SectionHeading } from "@/components/ui/design";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { fetchActiveCampaign } from "@/lib/admin/phase2.server";
import { getSessionUser } from "@/lib/user-account.server";

// Campaign banner + feature mode come from the database/env at request
// time; without this the homepage is static at build and a newly
// activated campaign never appears until the next deploy.
export const dynamic = "force-dynamic";

const MODULES = [
  {
    title: "৪০ দিনের অঙ্গীকার",
    detail: "নিজের জন্য, বাবা-মায়ের দোয়ার জন্য — নাম ছাড়াই নিরাপদ লেবেলে অঙ্গীকার আর শেয়ারযোগ্য কার্ড।",
    href: "/pledge",
  },
  {
    title: "আজকের চেক-ইন",
    detail: "আজও জেগেছেন? আলহামদুলিল্লাহ। জেলাভিত্তিক সম্মিলিত হিসাব, ব্যক্তিগত র‍্যাংকিং নয়।",
    href: "/checkin",
  },
  {
    title: "মসজিদ তালিকা",
    detail: "পাড়ার যাচাইকৃত মসজিদ খুঁজুন, জামাতের সময় দেখুন, নিজের মসজিদও যোগ করুন।",
    href: "/mosques",
  },
  {
    title: "কমিউনিটি দেয়াল",
    detail: "নাম গোপন রেখে একে অপরকে উৎসাহ দিন — একটা মাশাআল্লাহই অনেক সময় যথেষ্ট।",
    href: "/wall",
  },
  {
    title: "ফজরকিট (FajrKit)",
    detail: "মসজিদের পোস্টার আর ৪০ দিনের হাজিরা শিট — ব্রাউজারেই তৈরি, ছাপানোর জন্য প্রস্তুত।",
    href: "/fajrkit",
  },
  {
    title: "ওয়েক-আপ চেইন",
    detail: "বন্ধুকে ডাকুন, তিনি আরেকজনকে — ভোরে জাগার শৃঙ্খলটা এভাবেই বাড়ে।",
    href: "/wake-up",
  },
  {
    title: "অভিভাবক সহায়িকা",
    detail: "শিশু-কিশোরদের নিরাপদ ফজর যাতায়াত আর গোপনীয়তার সহজ নির্দেশনা।",
    href: "/safety",
  },
  {
    title: "আমার অগ্রগতি",
    detail: "৪০ দিনের পথে আজ কতদূর — নিজের হিসাব নিজের কাছেই, লজ্জা দেওয়ার জন্য নয়।",
    href: "/my",
  },
] as const;

const STEPS = [
  {
    title: "ইশার পর ঘুম, ভোরে জাগা",
    detail: "রাত জেগে ফোন ঘাঁটলে ফজর কঠিন হবেই। ইশার পর তাড়াতাড়ি ঘুমান — শরীরও বাঁচবে, ফজরও।",
  },
  {
    title: "আপনজনকে সঙ্গে নিন",
    detail:
      "বাবা-মা, সন্তান, পাশের বাসার চাচা — যাকে ভালোবাসেন, তার পরকালের জন্যও দোয়া আর ডাক দুটোই দিন। শিশুরা যাবে অভিভাবকের হাত ধরে।",
  },
  {
    title: "৪০ দিন ধরে রাখুন",
    detail: "একদিন মিস হলে হাল ছাড়বেন না। পরের ভোরটাই নতুন শুরু — অঙ্গীকার করে প্রতিদিন চেক-ইন করুন।",
  },
] as const;

export default async function HomePage() {
  const mode = getFeatureMode();
  const [campaign, sessionUser] = await Promise.all([fetchActiveCampaign(), getSessionUser()]);
  return (
    <div className="flex flex-col gap-6 sm:gap-10">
      <section className="rounded-card bg-emerald-deep p-5 text-white shadow-card sm:p-8">
        <Badge kind="gold">ফজরের আলোয় জাগুক বাংলাদেশ</Badge>
        <h1 className="mt-4 text-3xl font-bold leading-snug sm:text-4xl">
          ভোরের আজান শুনে
          <br />
          আপনজন নিয়ে মসজিদে চলুন
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-[1.7] text-white/90">
          এই দুনিয়ার ব্যস্ততা একদিন থামবে, পরকালের পুঁজি থেকে যাবে। রিজালুল ফজর নিজের, বাবা-মা, সন্তান আর
          প্রিয়জনদের জন্য ফজরের অভ্যাস গড়ার ছোট্ট একটা চেষ্টা — মসজিদকেন্দ্রিক, সম্পূর্ণ অরাজনৈতিক, আর শিশুদের
          গোপনীয়তায় কোনো আপস নয়।
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <PendingLink href="/pledge" className={buttonClass("gold")}>
            ৪০ দিনের অঙ্গীকার করুন →
          </PendingLink>
          <PendingLink href="/mosques" className={buttonClass("secondary")}>
            পাড়ার মসজিদ খুঁজুন
          </PendingLink>
          <ProfileButton loggedIn={Boolean(sessionUser)} variant="hero" />
        </div>
      </section>

      {campaign ? (
        <section
          aria-label="চলমান ক্যাম্পেইন"
          className="rounded-card border border-gold bg-cream p-5 shadow-card sm:p-6"
        >
          <Badge kind="gold">চলমান ক্যাম্পেইন</Badge>
          <h2 className="mt-2 text-xl font-bold text-emerald-deep">{campaign.title}</h2>
          {campaign.announcement ? (
            <p className="mt-2 leading-[1.7] text-ink">{campaign.announcement}</p>
          ) : null}
          {campaign.start_date || campaign.end_date ? (
            <p className="mt-2 text-sm text-text-muted">
              {campaign.start_date ?? ""} {campaign.end_date ? `— ${campaign.end_date}` : ""}
            </p>
          ) : null}
          <PendingLink href="/pledge" className={buttonClass("primary", "mt-4")}>
            অঙ্গীকার করুন
          </PendingLink>
        </section>
      ) : null}

      <section aria-labelledby="how-heading" className="space-y-4">
        <SectionHeading eyebrow="কীভাবে শুরু করবেন" title="তিনটা সহজ অভ্যাস">
          <span id="how-heading" className="sr-only">
            কীভাবে শুরু করবেন
          </span>
          বড় বড় কথা নয় — ছোট ছোট ভালো কাজই একদিন সুন্দর সমাজ গড়ে।
        </SectionHeading>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <Card key={step.title}>
              <p className="text-sm font-bold text-gold" aria-hidden="true">
                {["১", "২", "৩"][index]}
              </p>
              <h3 className="mt-1 text-base font-bold text-emerald-deep">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-[1.7] text-text-muted">{step.detail}</p>
            </Card>
          ))}
        </div>
      </section>

      <Card tone="cream">
        <SectionHeading eyebrow="ফজরের সময়" title="জামাতের সময়টা মসজিদ থেকেই নিশ্চিত করুন">
          এলাকাভেদে ফজরের ওয়াক্ত আর জামাতের সময় বদলায়, তাই এখানে অনুমানভিত্তিক সময় বসাই না। পাড়ার
          মসজিদের তালিকায় যাচাইকৃত মসজিদের জামাতের সময় দেখুন, না থাকলে মসজিদে জিজ্ঞেস করে নিন — আজান
          শুনেই বেরিয়ে পড়াটাই সবচেয়ে নির্ভরযোগ্য অ্যালার্ম।
        </SectionHeading>
        <PendingLink href="/mosques" className={buttonClass("secondary", "mt-4")}>
          মসজিদের জামাতের সময় দেখুন
        </PendingLink>
      </Card>

      <SafeNoticeBanner />

      <section aria-labelledby="modules-heading" className="space-y-4">
        <SectionHeading eyebrow="যা যা করতে পারবেন" title="ছোট ছোট ভালো কাজের জায়গা">
          <span id="modules-heading" className="sr-only">
            যা যা করতে পারবেন
          </span>
          প্রতিটাই ফ্রি, প্রতিটাই গোপনীয়তা মেনে।
        </SectionHeading>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {MODULES.map((item) => (
            <Card key={item.title}>
              <h3 className="text-base font-bold text-emerald-deep">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-[1.7] text-text-muted">{item.detail}</p>
              <PendingLink
                href={item.href}
                className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-hover no-underline hover:text-emerald-deep"
              >
                ব্যবহার করুন →
              </PendingLink>
            </Card>
          ))}
        </div>
      </section>

      <section id="project-status" aria-labelledby="project-status-heading" className="space-y-4">
        <h2 id="project-status-heading" className="text-lg font-bold text-emerald-deep sm:text-xl">
          সৎ হিসাব, কাল্পনিক সংখ্যা নয়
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
        <p className="text-sm leading-[1.7] text-text-muted">
          আমাদের নীতি ও গোপনীয়তার কথা জানতে{" "}
          <PendingLink
            href="/about"
            className="inline-flex min-h-11 items-center font-semibold text-emerald-hover no-underline hover:text-emerald-deep"
          >
            আমাদের সম্পর্কে ও নীতিমালা পড়ুন →
          </PendingLink>
        </p>
      </section>
    </div>
  );
}
