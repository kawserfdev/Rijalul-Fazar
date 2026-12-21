import type { Metadata } from "next";
import { PendingLink } from "@/components/ui/PendingButton";

export const metadata: Metadata = {
  title: "অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা | রিজালুল ফজর",
  description: "শিশু-কিশোরদের অভিভাবকের তত্ত্বাবধানে নিরাপদে ফজরের নামাজে অংশ নেওয়ার পূর্ণ নির্দেশনা।",
};

const SECTIONS = [
  {
    title: "অভিভাবকের তত্ত্বাবধানে অংশগ্রহণ",
    items: [
      "শিশু ও কিশোররা সবসময় অভিভাবক বা পরিবারের প্রাপ্তবয়স্ক সদস্যের সাথে মসজিদে যাতায়াত করবে।",
      "শিশুর অঙ্গীকার অভিভাবকের নিশ্চয়তা ছাড়া গ্রহণ করা হয় না।",
      "কোনো শিশুকে একা মসজিদে পাঠানো বা একা ফিরতে দেওয়া যাবে না।",
    ],
  },
  {
    title: "অভিভাবকদের পালাক্রম (রোটেশন)",
    items: [
      "কয়েকটি পরিবার মিলে পালা করে দায়িত্ব নিলে প্রতিদিন একই অভিভাবকের ওপর চাপ পড়ে না।",
      "পালার তালিকা পরিবারগুলোর নিজেদের মধ্যে থাকবে — এই প্ল্যাটফর্মে কারো ফোন নম্বর বা ঠিকানা প্রকাশ করা হয় না।",
      "কোনো দিন দায়িত্বপ্রাপ্ত অভিভাবক যেতে না পারলে শিশুরা সেদিন বাসায়ই নামাজ পড়বে; তত্ত্বাবধান ছাড়া পাঠানো যাবে না।",
    ],
  },
  {
    title: "তত্ত্বাবধানহীন সাক্ষাৎ নয়",
    items: [
      "শিশুদের কোনো তত্ত্বাবধানহীন দলীয় সাক্ষাৎ বা আড্ডা এই উদ্যোগের অংশ নয়।",
      "অপরিচিত কারো সাথে শিশুকে মসজিদে পাঠানো যাবে না।",
      "মসজিদের বাইরে শিশুদের জড়ো করা বা কোথাও নিয়ে যাওয়ার কোনো আয়োজন থাকলে অভিভাবককে আগে জানতে হবে।",
    ],
  },
  {
    title: "ইশার পর দ্রুত ঘুম",
    items: [
      "ফজরে সহজে ওঠার সবচেয়ে কার্যকর উপায় ইশার নামাজের পর দ্রুত ঘুমানো।",
      "রাতে মোবাইল ও টেলিভিশনের ব্যবহার কমালে ঘুম গভীর হয়, ফজরে ওঠা সহজ হয়।",
      "শিশুর ঘুমের ক্ষতি করে এমন কোনো আয়োজন এই উদ্যোগে নেই — বিশ্রামও ইবাদতের প্রস্তুতি।",
    ],
  },
  {
    title: "নিরাপদ যাতায়াত",
    items: [
      "পরিচিত ও আলোকিত পথ ব্যবহার করুন; অন্ধকার গলি এড়িয়ে চলুন।",
      "সম্ভব হলে প্রতিবেশী পরিবারগুলো একসাথে দল বেঁধে যাতায়াত করুন।",
      "রাস্তা পারাপারে শিশুর হাত ধরে রাখুন এবং যানবাহনের দিকে খেয়াল রাখুন।",
      "শিশুর যাতায়াতের পথ বা সময়সূচি কোথাও প্রকাশ করবেন না।",
    ],
  },
  {
    title: "মসজিদে সুরক্ষা",
    items: [
      "শিশুরা অভিভাবকের কাছাকাছি বসবে; নামাজ শেষে অভিভাবকের সাথেই বের হবে।",
      "মসজিদ কমিটি ও সংগঠকদের শিশু সুরক্ষার এই নির্দেশনা মেনে চলতে হবে।",
      "কোনো অস্বস্তিকর আচরণ চোখে পড়লে অভিভাবক সরাসরি মসজিদ কমিটিকে জানাবেন।",
      "শিশুদের ছবি তোলা বা ভিডিও করা এই উদ্যোগে সম্পূর্ণ নিষিদ্ধ।",
    ],
  },
] as const;

const STRICT_RESTRICTIONS = [
  "শিশুর কোনো প্রকাশ্য প্রোফাইল থাকবে না।",
  "শিশুর ছবি সংগ্রহ বা প্রকাশ করা হবে না।",
  "শিশুর ফোন নম্বর নেওয়া হবে না।",
  "বাসার ঠিকানা নেওয়া হবে না।",
  "যাতায়াতের নির্দিষ্ট পথ প্রকাশ করা হবে না।",
  "শিশুর ব্যক্তিগত হাজিরার ইতিহাস প্রকাশ করা হবে না।",
  "শিশুর অঙ্গীকার প্রকাশ্য দেয়ালে (Pledge Wall) দেখানো হবে না এবং তার সিরিয়াল নম্বর শেয়ারযোগ্য নয়।",
] as const;

export default function SafetyPage() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <section className="rounded-2xl border border-amber-200 bg-amber-50/90 p-5 shadow-xs sm:p-8">
        <p className="inline-flex items-center rounded-full bg-amber-200 px-3 py-1 text-xs font-semibold text-amber-950">
          শিশু নিরাপত্তা সবার আগে
        </p>
        <h1 className="mt-3 text-2xl font-bold leading-snug text-slate-950 sm:text-3xl">
          অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা
        </h1>
        <p className="mt-3 text-base leading-[1.7] text-slate-800">
          রিজালুল ফজরের প্রতিটি কার্যক্রমে শিশু-কিশোরদের নিরাপত্তাই প্রথম শর্ত। ফজরের অভ্যাস গড়ার আনন্দ যেন
          কখনো নিরাপত্তার ঝুঁকি না হয় — সেজন্য অভিভাবক, সংগঠক ও মসজিদ কমিটির জন্য এই নির্দেশনা।
        </p>
      </section>

      {SECTIONS.map((section) => (
        <section
          key={section.title}
          aria-labelledby={`safety-${section.title}`}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
        >
          <h2 id={`safety-${section.title}`} className="text-lg font-bold text-slate-950">
            {section.title}
          </h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-[1.7] text-slate-700 sm:text-base">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}

      <section
        aria-labelledby="safety-strict-restrictions"
        className="rounded-2xl border border-red-200 bg-red-50/80 p-5 shadow-xs sm:p-6"
      >
        <h2 id="safety-strict-restrictions" className="text-lg font-bold text-red-950">
          কঠোর নিষেধাজ্ঞা
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-[1.7] text-slate-800 sm:text-base">
          {STRICT_RESTRICTIONS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-bold text-slate-950">এরপর কী করবেন?</h2>
        <p className="mt-2 text-sm leading-[1.7] text-slate-700 sm:text-base">
          নির্দেশনা পড়া হলে অভিভাবক হিসেবে নিজের অঙ্গীকার করতে পারেন, অথবা কাছের যাচাইকৃত মসজিদ খুঁজে
          দেখতে পারেন।
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <PendingLink
            href="/pledge"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-emerald-900"
          >
            অঙ্গীকার করুন
          </PendingLink>
          <PendingLink
            href="/mosques"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 no-underline transition-colors hover:bg-slate-50"
          >
            মসজিদ খুঁজুন
          </PendingLink>
        </div>
      </section>
    </div>
  );
}
