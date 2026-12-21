import { PendingLink } from "@/components/ui/PendingButton";

export function AppFooter() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-2 px-4 py-6 text-sm leading-[1.7] text-slate-600 sm:px-6">
        <p className="font-semibold text-slate-800">রিজালুল ফজর (Rijalul Fajr)</p>
        <p>
          সম্পূর্ণ অরাজনৈতিক, গোপনীয়তা-সচেতন ও কমিউনিটি-ভিত্তিক উদ্যোগ। শিশুরা সবসময় অভিভাবকের সাথে মসজিদে
          যাবে এবং ইশার পর দ্রুত ঘুমানোর অভ্যাস গড়ে তুলবে।
        </p>
        <p>
          <PendingLink
            href="/safety"
            className="inline-flex min-h-11 items-center font-semibold text-emerald-800 no-underline hover:text-emerald-900"
          >
            অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা পড়ুন →
          </PendingLink>
        </p>
        <p className="text-xs text-slate-500">
          ব্যক্তিগত র‍্যাংকিং নয়—জেলা ও উপজেলা পর্যায়ে সম্মিলিত ইতিবাচক অগ্রগতিই আমাদের লক্ষ্য।
        </p>
      </div>
    </footer>
  );
}
