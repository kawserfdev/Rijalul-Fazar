import type { Metadata } from "next";
import { PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass, Card, SectionHeading } from "@/components/ui/design";

export const metadata: Metadata = {
  title: "আমাদের সম্পর্কে ও নীতিমালা | রিজালুল ফজর",
  description: "রিজালুল ফজরের লক্ষ্য, গোপনীয়তা, শিশু সুরক্ষা ও অরাজনৈতিক নীতিমালা।",
};

const WE_DO = [
  "নূন্যতম তথ্য সংগ্রহ — যা দরকার নেই, তা নিই না",
  "ছোট সংখ্যা গোপন রাখা — অল্প অংশগ্রহণকারীর হিসাব প্রকাশ করি না",
  "অভিভাবকের সরাসরি তত্ত্বাবধানে শিশুদের অংশগ্রহণ",
  "স্ব-প্রতিবেদিত ও যাচাইকৃত তথ্য স্পষ্টভাবে আলাদা করে দেখানো",
  "নিজের পাশাপাশি বাবা-মা ও আপনজনদের পরকালের জন্য দোয়ায় উৎসাহ",
] as const;

const WE_NEVER = [
  "শিশুদের কোনো পাবলিক প্রোফাইল, ছবি, ফোন নম্বর বা ঠিকানা গ্রহণ/প্রকাশ",
  "কারো ব্যক্তিগত ফোন নম্বর বা ঠিকানা প্রকাশ",
  "ব্যক্তিগত নামাজের লিডারবোর্ড বা লজ্জা দেওয়ার র‍্যাংকিং",
  "কোনো প্রকার দলীয় শ্লোগান বা রাজনৈতিক প্রচারণা",
  "কাল্পনিক পরিসংখ্যান, ভুয়া পৃষ্ঠপোষক বা অঘোষিত প্রচারণা",
] as const;

export default function AboutPage() {
  return (
    <div className="space-y-6 sm:space-y-8">
      <header>
        <p className="text-xs font-semibold text-emerald-hover">হোম › আমাদের সম্পর্কে ও নীতিমালা</p>
        <h1 className="mt-2 text-2xl font-bold leading-snug text-emerald-deep sm:text-3xl">
          আমাদের সম্পর্কে ও নীতিমালা
        </h1>
        <p className="mt-2 leading-[1.7] text-text-muted">
          রিজালুল ফজরের লক্ষ্য, গোপনীয়তা, শিশু সুরক্ষা আর ইসলামী নৈতিকতা — সহজ ভাষায়।
        </p>
      </header>

      <section className="rounded-card border border-gold bg-emerald-deep p-5 text-white shadow-card sm:p-8">
        <Badge kind="gold">মূল লক্ষ্য ও ভিশন</Badge>
        <p className="mt-4 text-xl font-bold leading-snug sm:text-2xl">
          “ইবাদতে ইখলাস, অংশগ্রহণে উৎসাহ, প্রযুক্তিতে নিরাপত্তা, আর সমাজে ইতিবাচক পরিবর্তন।”
        </p>
        <p className="mt-3 max-w-2xl leading-[1.7] text-white/90">
          আমরা চাই প্রতিটি পাড়ায় ভোরের আজানে মানুষ জাগুক — নিজে, বাবা-মা, সন্তান আর আপনজনদের নিয়ে।
          পরকালের পুঁজি গড়ার এই ছোট্ট চেষ্টা সম্পূর্ণ অরাজনৈতিক ও গোপনীয়তা-সচেতন।
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <h2 className="text-lg font-bold text-emerald-deep">আমরা যা করি</h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-[1.7] text-ink">
            {WE_DO.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden="true" className="font-bold text-emerald-hover">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="text-lg font-bold text-warning-ink">আমরা যা কখনোই করি না</h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-[1.7] text-ink">
            {WE_NEVER.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden="true" className="font-bold text-warning-ink">
                  ✕
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card tone="cream">
        <SectionHeading eyebrow="নৈতিকতা" title="ইসলামী নৈতিকতা ও অরাজনৈতিক অবস্থান">
          সালাত একমাত্র আল্লাহর সন্তুষ্টির জন্য (ইখলাস)। রিয়া বা লোকদেখানো এড়াতে ব্যক্তিগত নাম প্রকাশের বদলে
          শুধু বেনামী প্রিসেট উপাধি ব্যবহার করি। প্ল্যাটফর্মটি কোনো দলীয় রাজনীতির ঊর্ধ্বে — মসজিদ সবার, ফজর
          সবার।
        </SectionHeading>
      </Card>

      <Card>
        <SectionHeading eyebrow="যোগাযোগ" title="কিছু জানাতে চান?">
          মসজিদের তথ্য সংশোধন, গোপনীয়তা নিয়ে অভিযোগ বা সাধারণ জিজ্ঞাসা — মসজিদ জমা দেওয়ার ফর্মে আয়োজকের
          যোগাযোগ গোপন থাকে, শুধু যাচাইয়ের কাজে ব্যবহার হয়। শিশু নিরাপত্তা নিয়ে বিস্তারিত পড়ুন অভিভাবক
          সহায়িকায়।
        </SectionHeading>
        <div className="mt-4 flex flex-wrap gap-3">
          <PendingLink href="/mosques" className={buttonClass("primary")}>
            মসজিদ তালিকা ও জমা দিন
          </PendingLink>
          <PendingLink href="/safety" className={buttonClass("secondary")}>
            অভিভাবক সহায়িকা পড়ুন
          </PendingLink>
          <PendingLink href="/sponsors" className={buttonClass("quiet")}>
            স্বচ্ছ পৃষ্ঠপোষক বোর্ড →
          </PendingLink>
        </div>
      </Card>
    </div>
  );
}
