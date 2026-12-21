import type { Metadata } from "next";
import { fetchSponsors } from "@/lib/admin/phase2.server";
import { toBanglaDigits } from "@/lib/date";

export const metadata: Metadata = {
  title: "সহযোগী ও পৃষ্ঠপোষক | রিজালুল ফজর",
  description: "রিজালুল ফজরের স্বচ্ছ পৃষ্ঠপোষক তালিকা।",
};

export const dynamic = "force-dynamic";

export default async function SponsorsPage() {
  const sponsors = await fetchSponsors(true);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">সহযোগী ও পৃষ্ঠপোষক</h1>
        <p className="mt-2 leading-[1.7] text-slate-700">
          স্বচ্ছতার নীতি অনুযায়ী সব পৃষ্ঠপোষক এখানে প্রকাশ করা হয়। কোনো অঘোষিত প্রচারণা বা অর্থের বিনিময়ে
          প্রচার এই প্ল্যাটফর্মে হয় না। পরিমাণ জানা থাকলে তা-ও দেখানো হয়।
        </p>
      </header>
      {sponsors.length === 0 ? (
        <section className="rounded-2xl border bg-white p-6 text-center">
          <p className="text-slate-700">
            এখনো কোনো পৃষ্ঠপোষক তালিকাভুক্ত নেই। তালিকা খালি থাকলে তা-ই সৎভাবে দেখানো হয়।
          </p>
        </section>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {sponsors.map((sponsor) => (
            <li key={sponsor.id} className="rounded-2xl border bg-white p-5">
              <p className="text-lg font-bold">{sponsor.name}</p>
              {sponsor.note ? <p className="mt-1 text-slate-700">{sponsor.note}</p> : null}
              {sponsor.amount_bdt !== null ? (
                <p className="mt-2 text-sm font-semibold text-emerald-900">
                  সহযোগিতা: ৳{toBanglaDigits(sponsor.amount_bdt.toLocaleString("en-IN"))}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
