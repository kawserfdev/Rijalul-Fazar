import { Icon } from "@/components/ui/Icon";
import { PendingLink } from "@/components/ui/PendingButton";

const linkClass =
  "inline-flex min-h-11 items-center text-white/90 no-underline hover:text-gold-highlight";

export function AppFooter() {
  return (
    <footer className="mt-auto bg-emerald-deep text-white">
      <div className="mx-auto grid w-full max-w-[1280px] gap-8 px-4 py-10 text-sm leading-[1.7] sm:px-8 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.2fr]">
        <div>
          <p className="flex items-center gap-3">
            <Icon name="mosque" size={36} className="text-gold-highlight" />
            <span>
              <span className="block text-xl font-bold leading-tight">রিজালুল ফজর</span>
              <span className="block text-sm text-white/85">Rijalul Fajr</span>
            </span>
          </p>
          <p className="mt-3 text-white/85">ফজরের আলোয় জাগুক বাংলাদেশ</p>
          <p className="mt-2 max-w-sm text-white/70">
            সম্পূর্ণ অরাজনৈতিক, গোপনীয়তা-সচেতন উদ্যোগ। শিশুরা সবসময় অভিভাবকের সাথে মসজিদে যাবে।
          </p>
        </div>
        <nav aria-label="দ্রুত লিংক">
          <h2 className="font-bold text-gold-highlight">দ্রুত লিংক</h2>
          <ul className="mt-1">
            <li>
              <PendingLink href="/about" className={linkClass}>
                আমাদের সম্পর্কে
              </PendingLink>
            </li>
            <li>
              <PendingLink href="/safety" className={linkClass}>
                সাহায্য কেন্দ্র
              </PendingLink>
            </li>
            <li>
              <PendingLink href="/about" className={linkClass}>
                যোগাযোগ
              </PendingLink>
            </li>
          </ul>
        </nav>
        <nav aria-label="আমাদের নীতি">
          <h2 className="font-bold text-gold-highlight">আমাদের নীতি</h2>
          <ul className="mt-1">
            <li>
              <PendingLink href="/about" className={linkClass}>
                গোপনীয়তা নীতি
              </PendingLink>
            </li>
            <li>
              <PendingLink href="/safety" className={linkClass}>
                নিরাপত্তা নীতি
              </PendingLink>
            </li>
            <li>
              <PendingLink href="/about" className={linkClass}>
                ব্যবহারবিধি
              </PendingLink>
            </li>
          </ul>
        </nav>
        <div>
          <h2 className="font-bold text-gold-highlight">আমাদের সাথে থাকুন</h2>
          <p className="mt-3 flex gap-3" aria-hidden="true">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#1877f2] font-bold">
              f
            </span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#ff0000] font-bold">
              ▶
            </span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-black font-bold">
              𝕏
            </span>
          </p>
          <p className="mt-2 text-white/70">সামাজিক মাধ্যম শীঘ্রই আসছে, ইনশাআল্লাহ।</p>
        </div>
        <p className="font-semibold leading-[1.9] text-gold-highlight lg:text-right">
          ইবাদতে ইখলাস,
          <br />
          অংশগ্রহণে উৎসাহ,
          <br />
          প্রযুক্তিতে নিরাপত্তা
        </p>
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-white/80 sm:px-8">
          <p>© ২০২৬ Rijalul Fajr. সর্বস্বত্ব সংরক্ষিত।</p>
          <p>
            বাংলাদেশের জন্য, আমাদের সমাজের জন্য{" "}
            <Icon name="favorite" size={14} className="text-red-400" filled />
          </p>
        </div>
      </div>
    </footer>
  );
}
