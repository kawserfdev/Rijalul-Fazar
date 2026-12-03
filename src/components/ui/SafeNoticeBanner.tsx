export function SafeNoticeBanner() {
  return (
    <section
      id="safety-guidance"
      aria-labelledby="safety-notice-title"
      className="rounded-2xl border border-amber-200 bg-amber-50/90 p-5 text-slate-900 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-200 text-sm font-bold text-amber-950"
          >
            !
          </span>
          <h2 id="safety-notice-title" className="text-base font-bold text-amber-950 sm:text-lg">
            অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা
          </h2>
        </div>

        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-[1.7] text-slate-800 sm:text-base">
          <li>শিশু ও কিশোররা সবসময় অভিভাবকের সাথে মসজিদে যাতায়াত করবে।</li>
          <li>ফজরে সহজে ওঠার জন্য ইশার নামাজের পর দ্রুত ঘুমানোর অভ্যাস গড়ে তুলুন।</li>
          <li>
            কোনো শিশুর ছবি, ফোন নম্বর, বাসার ঠিকানা, যাতায়াতের পথ বা ব্যক্তিগত প্রোফাইল এই
            প্ল্যাটফর্মে কখনো সংগ্রহ বা প্রকাশ করা হবে না।
          </li>
        </ul>
      </div>
    </section>
  );
}
