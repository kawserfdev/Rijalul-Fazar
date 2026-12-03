import { SafeNoticeBanner } from "@/components/ui/SafeNoticeBanner";
import { StatusState } from "@/components/ui/StatusState";

const PLANNED_MODULES = [
  {
    title: "৪০ দিনের ফজর অঙ্গীকার ওয়াল",
    detail: "অ্যাকাউন্ট ছাড়াই নিরাপদ অঙ্গীকার ও শেয়ারযোগ্য কার্ড (পরিকল্পিত)।",
  },
  {
    title: "বাংলাদেশ ফজর মানচিত্র",
    detail: "ব্যক্তিগত র‍্যাংকিং নয়—জেলা ও উপজেলা ভিত্তিক সম্মিলিত অগ্রগতি (পরিকল্পিত)।",
  },
  {
    title: "ফজরকিট (FajrKit)",
    detail: "মসজিদের পোস্টার, নোটিশ ও প্রিন্টযোগ্য উপস্থিতি শিট তৈরি (পরিকল্পিত)।",
  },
  {
    title: "মসজিদ উপস্থিতি ও অভিভাবক গাইড",
    detail: "স্ব-প্রতিবেদিত ও যাচাইকৃত মসজিদ উপস্থিতির স্বচ্ছ পার্থক্য (পরিকল্পিত)।",
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs sm:p-8">
        <p className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">
          ধাপ ১এ • বাংলা-প্রথম প্রযুক্তিগত ভিত্তি
        </p>
        <h1 className="mt-3 text-2xl font-bold leading-snug text-slate-950 sm:text-3xl">
          নিরাপদ ও নিয়মিত ফজরের নামাজের অভ্যাস গড়ে তুলি একসাথে
        </h1>
        <p className="mt-3 text-base leading-[1.7] text-slate-700">
          রিজালুল ফজর (Rijalul Fajr) একটি বাংলা-প্রথম, মোবাইল-বান্ধব, অরাজনৈতিক ও গোপনীয়তা-সচেতন
          কমিউনিটি প্ল্যাটফর্ম—যা মসজিদ, অভিভাবক, আয়োজক, শিশু-কিশোর ও তরুণদের নিয়মিত ফজরের নামাজে
          উৎসাহিত করতে তৈরি হচ্ছে।
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href="#safety-guidance"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white no-underline transition-colors hover:bg-emerald-900"
          >
            নিরাপত্তা নির্দেশনা পড়ুন
          </a>
          <a
            href="#project-status"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 no-underline transition-colors hover:bg-slate-50"
          >
            প্রকল্পের বর্তমান অবস্থা
          </a>
        </div>
      </section>

      <SafeNoticeBanner />

      <section id="project-status" aria-labelledby="project-status-heading" className="space-y-4">
        <h2 id="project-status-heading" className="text-lg font-bold text-slate-950 sm:text-xl">
          বর্তমান বাস্তবায়ন অবস্থা
        </h2>

        <StatusState
          variant="empty"
          title="জেলাভিত্তিক অংশগ্রহণের তথ্য এখনো সংযুক্ত হয়নি"
          description="বর্তমানে কেবল প্রযুক্তিগত ভিত্তি (Phase 1A) তৈরি হয়েছে। ডাটাবেস ও নিরাপত্তা স্তর যুক্ত হওয়ার পর এখানে বাস্তব ও যাচাইকৃত সম্মিলিত তথ্য প্রদর্শিত হবে—কোনো কাল্পনিক সংখ্যা দেখানো হয় না।"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {PLANNED_MODULES.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-[1.7] text-slate-600">{item.detail}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
