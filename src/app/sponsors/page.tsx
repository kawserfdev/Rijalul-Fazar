import type { Metadata } from "next";
import { PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass, Card, SectionHeading } from "@/components/ui/design";
import { fetchSponsors } from "@/lib/admin/phase2.server";
import { toBanglaDigits } from "@/lib/date";

export const metadata: Metadata = {
  title: "সহযোগী ও পৃষ্ঠপোষক | রিজালুল ফজর",
  description: "রিজালুল ফজরের স্বচ্ছ পৃষ্ঠপোষক তালিকা।",
};

export const dynamic = "force-dynamic";

const PROMISES = [
  "কোনো কাল্পনিক হিসাব নয়",
  "অপ্রকাশিত পেইড প্রমোশন নিষিদ্ধ",
  "সম্পূর্ণ অরাজনৈতিক প্ল্যাটফর্ম",
] as const;

export default async function SponsorsPage() {
  const sponsors = await fetchSponsors(true);
  return (
    <div className="space-y-6 sm:space-y-8">
      <header>
        <p className="text-xs font-semibold text-emerald-hover">হোম › পৃষ্ঠপোষক বোর্ড ও স্বচ্ছতা</p>
        <h1 className="mt-2 text-2xl font-bold leading-snug text-emerald-deep sm:text-3xl">
          স্বচ্ছ পৃষ্ঠপোষক বোর্ড
        </h1>
        <p className="mt-2 max-w-2xl leading-[1.7] text-text-muted">
          কোনো গোপন প্রচারণা নয় — যারা এই ভালো কাজে সহযোগিতা করেন, তাদের নাম এখানে খোলাখুলি থাকে।
          পরিমাণ জানা থাকলে তা-ও দেখানো হয়। আল্লাহ তাদের দান কবুল করুন।
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {PROMISES.map((promise) => (
            <li key={promise}>
              <Badge kind="verified">{promise}</Badge>
            </li>
          ))}
        </ul>
      </header>

      <section aria-labelledby="sponsor-list-heading" className="space-y-4">
        <SectionHeading eyebrow="সহযোগীগণ" title="যারা পাশে আছেন">
          <span id="sponsor-list-heading" className="sr-only">
            যারা পাশে আছেন
          </span>
        </SectionHeading>
        {sponsors.length === 0 ? (
          <Card tone="cream" className="text-center">
            <p className="leading-[1.7] text-ink">
              এখনো কোনো পৃষ্ঠপোষক তালিকাভুক্ত নেই। তালিকা খালি থাকলে তা-ই সৎভাবে দেখানো হয় — ভুয়া নাম
              বসিয়ে বড় দেখানোর ইচ্ছা আমাদের নেই।
            </p>
          </Card>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {sponsors.map((sponsor) => (
              <li key={sponsor.id}>
                <Card className="h-full">
                  {sponsor.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- sponsor logo from validated https URL / storage
                    <img
                      src={sponsor.logo_url}
                      alt={`${sponsor.name} লোগো`}
                      width={96}
                      height={96}
                      loading="lazy"
                      className="mb-3 h-24 w-24 rounded-card border border-border-sage bg-white object-contain p-2"
                    />
                  ) : null}
                  <p className="text-lg font-bold text-emerald-deep">{sponsor.name}</p>
                  {sponsor.note ? (
                    <p className="mt-1.5 text-sm leading-[1.7] text-text-muted">{sponsor.note}</p>
                  ) : null}
                  {sponsor.amount_bdt !== null ? (
                    <p className="mt-3 text-sm font-semibold text-emerald-hover">
                      সহযোগিতা: ৳{toBanglaDigits(sponsor.amount_bdt.toLocaleString("en-IN"))}
                    </p>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-card border border-gold bg-cream p-5 shadow-card sm:p-6">
        <h2 className="text-lg font-bold text-emerald-deep sm:text-xl">
          আপনিও কি এই ভালো কাজে পাশে দাঁড়াতে চান?
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-[1.7] text-text-muted">
          সাদকায়ে জারিয়ার নিয়তে সহযোগিতা করতে চাইলে আমাদের নীতিমালা পড়ে নিন — স্বচ্ছতা আর অরাজনৈতিক
          অবস্থান আমাদের কাছে সবার আগে।
        </p>
        <PendingLink href="/about" className={buttonClass("primary", "mt-4")}>
          নীতিমালা পড়ুন →
        </PendingLink>
      </section>
    </div>
  );
}
