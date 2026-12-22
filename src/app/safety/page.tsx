import type { Metadata } from "next";
import { PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";
import {
  SafetyChecklist,
  SafetyEscalationForm,
  SafetyFaq,
  SafetyPrintButton,
} from "./SafetyClient";

export const metadata: Metadata = {
  title: "অভিভাবক সহায়িকা ও শিশু সুরক্ষা গাইড | রিজালুল ফজর",
  description: "শিশু-কিশোরদের অভিভাবকের তত্ত্বাবধানে নিরাপদে ফজরের নামাজে অংশ নেওয়ার পূর্ণ নির্দেশনা।",
};

/**
 * Parent Safety Guide (Stitch 8._parent_safety_guide, HTML-exact order):
 * header + action chips → stat cards → quote → core principles → teens →
 * parent commitment (+ device checklist) → strict privacy policy →
 * resource kit → FAQs → safety report form → next steps.
 * No invented family counts, no fake PDF downloads (print/save-as-PDF),
 * and the report form never asks for a child's personal details.
 */

const CORE_PRINCIPLES = [
  {
    icon: "check_circle",
    title: "সরাসরি অভিভাবকের তত্ত্বাবধান (Direct Guardian Supervision)",
    body: "কখনো শিশুকে একা বা অচেনা কারো সাথে অন্ধকারে মসজিদে পাঠাবেন না। সর্বদা অভিভাবকের সাথে বা সরাসরি তত্ত্বাবধানে যাতায়াত নিশ্চিত করুন। শিশুর অঙ্গীকার অভিভাবকের নিশ্চয়তা ছাড়া গ্রহণ করা হয় না।",
  },
  {
    icon: "check_circle",
    title: "নিরাপদ যাতায়াত ও সময় নির্ধারণ (Safe Commute & Timing)",
    body: "ভোরের আলো ফোটার আগে পর্যাপ্ত আলোকিত ও পরিচিত পথ ব্যবহার করুন, রাস্তা পারাপারে শিশুর হাত ধরে রাখুন। রাতে এশার পর দ্রুত ঘুমানোর (Early Sleep) অভ্যাস গড়ে তুলুন — মোবাইল ও টেলিভিশন কমালে ঘুম গভীর হয়।",
  },
  {
    icon: "check_circle",
    title: "অভিভাবক রোটেশন ও প্রতিবেশী সহযোগিতা (Guardian Rotation)",
    body: "একই পাড়ার পরিচিত অভিভাবকরা পালাক্রমে বা দলবদ্ধ হয়ে শিশুদের নিয়ে মসজিদে যাতায়াত করতে পারেন। পালার তালিকা পরিবারগুলোর নিজেদের মধ্যে থাকবে — কারো ফোন নম্বর বা ঠিকানা এখানে প্রকাশ করা হয় না। কোনো দিন দায়িত্বপ্রাপ্ত অভিভাবক যেতে না পারলে শিশুরা সেদিন বাসায়ই নামাজ পড়বে।",
  },
  {
    icon: "check_circle",
    title: "মসজিদে শিশু-বান্ধব পরিবেশ (Mosque Safeguarding)",
    body: "মসজিদে শিশুদের ইতিবাচকভাবে স্বাগত জানাতে মসজিদ কমিটি ও ইমাম সাহেবের সাথে সমন্বয় করুন। শিশুরা অভিভাবকের কাছাকাছি বসবে, নামাজ শেষে অভিভাবকের সাথেই বের হবে। কোনো অস্বস্তিকর আচরণ চোখে পড়লে অভিভাবক সরাসরি মসজিদ কমিটিকে জানাবেন।",
  },
  {
    icon: "block",
    title: "তত্ত্বাবধানহীন সাক্ষাৎ নয়",
    body: "শিশুদের কোনো তত্ত্বাবধানহীন দলীয় সাক্ষাৎ বা আড্ডা এই উদ্যোগের অংশ নয়। মসজিদের বাইরে শিশুদের জড়ো করা বা কোথাও নিয়ে যাওয়ার কোনো আয়োজন থাকলে অভিভাবককে আগে জানতে হবে।",
  },
  {
    icon: "bedtime",
    title: "ইশার পর দ্রুত ঘুম",
    body: "ফজরে সহজে ওঠার সবচেয়ে কার্যকর উপায় ইশার নামাজের পর দ্রুত ঘুমানো। শিশুর ঘুমের ক্ষতি করে এমন কোনো আয়োজন এই উদ্যোগে নেই — বিশ্রামও ইবাদতের প্রস্তুতি।",
  },
] as const;

const TEEN_GUIDANCE = [
  "দলবদ্ধভাবে মসজিদে যাতায়াত করা (কখনো একা নির্জন পথ নয়)।",
  "বাসা থেকে বের হওয়ার আগে ও ফেরার পর অভিভাবককে জানানো।",
  "অন্ধকার বা স্বল্প আলোকিত পথে টর্চলাইট বা আলোকিত পথ ব্যবহার করা।",
  "যেকোনো অপরিচিত আচরণ বা অসুবিধায় অভিভাবক বা মসজিদ কমিটিকে জানানো।",
] as const;

const STRICT_RESTRICTIONS = [
  "কোনো শিশুর ছবি বা প্রোফাইল নেওয়া হয় না।",
  "কোনো শিশুর ফোন নম্বর বা বাড়ির ঠিকানা সংগ্রহ করা হয় না।",
  "কোনো শিশুর ব্যক্তিগত ফজর হাজিরা বা লিডারবোর্ড প্রকাশ করা হয় না।",
  "শিশুদের কোনো তথ্য পাবলিক কমিউনিটি দেয়ালে প্রদর্শিত হয় না।",
  "শিশুর যাতায়াতের নির্দিষ্ট পথ বা সময়সূচি প্রকাশ করা হয় না।",
  "একা বা অপরিচিত কারো সাথে কোনো মিটআপ কঠোরভাবে নিষিদ্ধ।",
] as const;

const cardClass =
  "rounded-lg border border-border-sage bg-white p-gutter-lg shadow-card sm:p-gutter-xl";
const headingClass = "font-headline text-headline-lg-mobile text-emerald-deep";

export default function SafetyPage() {
  return (
    <div className="flex flex-col gap-section-sm">
      {/* Header + action chips */}
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <Badge kind="gold">
            <Icon name="verified_user" size={14} />
            শিশু নিরাপত্তা সবার আগে
          </Badge>
          <h1 className="font-display text-display-lg-mobile text-emerald-deep lg:text-display-lg">
            অভিভাবক সহায়িকা ও শিশু সুরক্ষা গাইড (Parent Safety Guide)
          </h1>
          <p className="max-w-2xl text-body-lg text-text-muted">
            শিশু ও কিশোরদের ফজরকেন্দ্রিক কার্যক্রম নিরাপদ, আনন্দময় ও সঠিক উপায়ে পরিচালনা করার নির্দেশিকা।
          </p>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          <PendingLink href="#core-principles" className={buttonClass("primary")}>
            <Icon name="menu_book" size={18} />
            বিস্তারিত গাইড
          </PendingLink>
          <PendingLink href="#safety-checklist" className={buttonClass("secondary")}>
            <Icon name="fact_check" size={18} />
            সেফটি চেকলিস্ট
          </PendingLink>
          <PendingLink href="#resource-kit" className={buttonClass("secondary")}>
            <Icon name="download" size={18} />
            পিডিএফ কিট
          </PendingLink>
          <PendingLink href="#safety-report" className={buttonClass("secondary")}>
            <Icon name="shield" size={18} />
            সেফটি রিপোর্ট
          </PendingLink>
        </div>
      </div>

      {/* Stat cards — honest standards, no invented family counts */}
      <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
        {[
          { icon: "verified_user", label: "নিরাপত্তা স্ট্যান্ডার্ড", value: "শিশু সুরক্ষা সবার আগে" },
          { icon: "groups", label: "অভিভাবক তত্ত্বাবধান", value: "সবসময় বাধ্যতামূলক" },
          { icon: "article", label: "নির্দেশিকা সংখ্যা", value: "৬টি মূল নীতি" },
          { icon: "lock", label: "গোপনীয়তা সুরক্ষা", value: "সম্পূর্ণ প্রাইভেট" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col gap-gutter-xs rounded-lg border border-border-sage bg-white p-gutter-lg shadow-card"
          >
            <span className="flex items-center gap-gutter-xs text-label-sm text-text-muted">
              <Icon name={stat.icon} size={16} className="text-emerald-deep" />
              {stat.label}
            </span>
            <span className="font-headline text-headline-md text-emerald-deep">{stat.value}</span>
          </div>
        ))}
      </div>

      {/* Quote card */}
      <section className="rounded-lg border border-border-sage bg-cream p-gutter-lg shadow-card sm:p-gutter-xl">
        <h2 className={headingClass}>
          “শিশুর ফজরের অভ্যাস হোক নিরাপদ, আনন্দময় ও পারিবারিক স্নেহে পূর্ণ”
        </h2>
        <p className="mt-gutter-sm max-w-2xl text-body-lg text-ink">
          বাবার হাত ধরে ভোরের পথে হাঁটা — এই ছোট্ট যাত্রাই একদিন তার পরকালের বড় পুঁজি হবে, ইনশাআল্লাহ।
          নিরাপত্তাই প্রথম শর্ত, যেন আনন্দ কখনো ঝুঁকি না হয়।
        </p>
        <div className="mt-gutter-lg">
          <SafetyPrintButton>সম্পূর্ণ গাইডবুক প্রিন্ট / PDF হিসেবে রাখুন</SafetyPrintButton>
        </div>
      </section>

      {/* Core safety principles */}
      <section id="core-principles" aria-labelledby="core-heading" className="space-y-gutter-md">
        <h2 id="core-heading" className={headingClass}>
          মূল সুরক্ষানীতি ও নির্দেশিকা (Core Safety Principles)
        </h2>
        <div className="grid gap-gutter-md md:grid-cols-2">
          {CORE_PRINCIPLES.map((principle) => (
            <article key={principle.title} className={cardClass}>
              <h3 className="flex items-start gap-gutter-sm font-headline text-headline-md text-emerald-deep">
                <Icon name={principle.icon} size={22} className="mt-0.5 shrink-0" />
                {principle.title}
              </h3>
              <p className="mt-gutter-sm text-body-md text-ink">{principle.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Guidance for teens */}
      <section aria-labelledby="teens-heading" className={cardClass}>
        <h2 id="teens-heading" className={headingClass}>
          কিশোর ও তরুণদের জন্য পরামর্শ (Guidance for Teens)
        </h2>
        <ul className="mt-gutter-lg space-y-gutter-sm">
          {TEEN_GUIDANCE.map((item) => (
            <li key={item} className="flex items-start gap-gutter-sm text-body-md text-ink">
              <Icon name="arrow_right" size={20} className="mt-0.5 shrink-0 text-emerald-deep" />
              {item}
            </li>
          ))}
        </ul>
      </section>

      {/* Parent commitment + device checklist */}
      <section aria-labelledby="commitment-heading" className={cardClass}>
        <h2 id="commitment-heading" className={headingClass}>
          অভিভাবক প্রতিজ্ঞা ও চেক-ইন (Parent Commitment)
        </h2>
        <p className="mt-gutter-sm max-w-2xl text-body-lg text-ink">
          আমি অভিভাবক হিসেবে আমার সন্তানের নিরাপত্তা, ফজর সালাতের অভ্যাস ও ধর্মীয় মূল্যবোধের তত্ত্বাবধান
          করতে সচেষ্ট থাকব।
        </p>
        <div className="mt-gutter-lg">
          <PendingLink href="/pledge" className={buttonClass("primary")}>
            অভিভাবক হিসেবে প্রতিজ্ঞা করুন
            <Icon name="arrow_forward" size={18} />
          </PendingLink>
        </div>
      </section>

      <div id="safety-checklist">
        <SafetyChecklist />
      </div>

      {/* Strict privacy policy */}
      <section
        aria-labelledby="privacy-policy-heading"
        className="rounded-lg border border-warning-border bg-warning-bg p-gutter-lg shadow-card sm:p-gutter-xl"
      >
        <h2
          id="privacy-policy-heading"
          className="flex items-center gap-gutter-sm font-headline text-headline-lg-mobile text-warning-ink"
        >
          <Icon name="policy" size={24} />
          কঠোর গোপনীয়তা ও সুরক্ষা নীতিমালা
        </h2>
        <ul className="mt-gutter-lg space-y-gutter-sm">
          {STRICT_RESTRICTIONS.map((item) => (
            <li key={item} className="flex items-start gap-gutter-sm text-body-md text-ink">
              <Icon name="block" size={20} className="mt-0.5 shrink-0 text-warning-ink" />
              {item}
            </li>
          ))}
        </ul>
      </section>

      {/* Downloadable resource kit — real actions only */}
      <section id="resource-kit" aria-labelledby="resources-heading" className={cardClass}>
        <h2 id="resources-heading" className={`${headingClass} flex items-center gap-gutter-sm`}>
          <Icon name="download" size={24} />
          ডাউনলোডেবল রিসোর্স কিট
        </h2>
        <ul className="mt-gutter-lg space-y-gutter-sm">
          <li className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-border-sage bg-sage px-gutter-lg py-gutter-md">
            <span className="text-body-md font-semibold text-ink">
              ১. শিশু-কিশোরদের ফজর রুটিন ও ট্র্যাকার চার্ট
            </span>
            <PendingLink href="/my" className={buttonClass("secondary")}>
              <Icon name="event_available" size={18} />
              ট্র্যাকার খুলুন
            </PendingLink>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-border-sage bg-sage px-gutter-lg py-gutter-md">
            <span className="text-body-md font-semibold text-ink">
              ২. অভিভাবকদের জন্য হ্যান্ডবুক ও চেকলিস্ট
            </span>
            <SafetyPrintButton>প্রিন্ট / PDF রাখুন</SafetyPrintButton>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-gutter-md rounded-md border border-border-sage bg-sage px-gutter-lg py-gutter-md">
            <span className="text-body-md font-semibold text-ink">
              ৩. মসজিদ কমিটির চাইল্ড সেফগার্ডিং গাইড
            </span>
            <PendingLink href="/mosques" className={buttonClass("secondary")}>
              <Icon name="mosque" size={18} />
              মসজিদ খুঁজুন
            </PendingLink>
          </li>
        </ul>
      </section>

      {/* FAQs */}
      <section aria-labelledby="faq-heading" className="space-y-gutter-md">
        <h2 id="faq-heading" className={headingClass}>
          সাধারণ প্রশ্নোত্তর (FAQs for Parents)
        </h2>
        <SafetyFaq />
      </section>

      {/* Safety report */}
      <div id="safety-report">
        <SafetyEscalationForm />
      </div>

      <section className={cardClass}>
        <h2 className={headingClass}>এরপর কী করবেন?</h2>
        <p className="mt-gutter-sm text-body-md text-ink">
          নির্দেশনা পড়া হলে অভিভাবক হিসেবে নিজের অঙ্গীকার করতে পারেন, অথবা কাছের যাচাইকৃত মসজিদ খুঁজে
          দেখতে পারেন।
        </p>
        <div className="mt-gutter-lg flex flex-wrap gap-gutter-sm">
          <PendingLink href="/pledge" className={buttonClass("primary")}>
            <Icon name="event_available" size={18} />
            অঙ্গীকার করুন
          </PendingLink>
          <PendingLink href="/mosques" className={buttonClass("secondary")}>
            <Icon name="mosque" size={18} />
            মসজিদ খুঁজুন
          </PendingLink>
        </div>
      </section>
    </div>
  );
}
