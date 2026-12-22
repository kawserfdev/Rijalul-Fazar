import { PendingLink } from "@/components/ui/PendingButton";

export function AppFooter() {
  return (
    <footer className="mt-auto bg-emerald-deep text-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-8 text-sm leading-[1.7] sm:px-6">
        <p className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-button bg-gold text-base font-bold text-ink"
          >
            ফ
          </span>
          <span className="text-base font-bold">রিজালুল ফজর (RIJALUL FAJR)</span>
        </p>
        <p className="font-medium text-gold-highlight">
          ইবাদতে ইখলাস, অংশগ্রহণে উৎসাহ, প্রযুক্তিতে নিরাপত্তা, আর সমাজে ইতিবাচক পরিবর্তন।
        </p>
        <p className="max-w-2xl text-white/85">
          সম্পূর্ণ অরাজনৈতিক, গোপনীয়তা-সচেতন ও কমিউনিটি-ভিত্তিক উদ্যোগ। নিজের পাশাপাশি বাবা-মা, সন্তান আর
          প্রিয়জনদের পরকালের জন্যও দোয়া করি — শিশুরা সবসময় অভিভাবকের সাথে মসজিদে যাবে এবং ইশার পর দ্রুত
          ঘুমানোর অভ্যাস গড়ে তুলবে।
        </p>
        <p className="flex flex-wrap gap-x-5">
          <PendingLink
            href="/safety"
            className="inline-flex min-h-11 items-center font-semibold text-white no-underline hover:text-gold-highlight"
          >
            অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা পড়ুন →
          </PendingLink>
          <PendingLink
            href="/about"
            className="inline-flex min-h-11 items-center font-semibold text-white no-underline hover:text-gold-highlight"
          >
            আমাদের সম্পর্কে ও নীতিমালা →
          </PendingLink>
          <PendingLink
            href="/pledge"
            className="inline-flex min-h-11 items-center font-semibold text-white no-underline hover:text-gold-highlight"
          >
            ৪০ দিনের অঙ্গীকার শুরু করুন →
          </PendingLink>
        </p>
        <p className="text-xs text-white/70">
          ব্যক্তিগত র‍্যাংকিং নয়—জেলা ও উপজেলা পর্যায়ে সম্মিলিত ইতিবাচক অগ্রগতিই আমাদের লক্ষ্য। আজও জেগেছেন,
          আলহামদুলিল্লাহ।
        </p>
      </div>
    </footer>
  );
}
