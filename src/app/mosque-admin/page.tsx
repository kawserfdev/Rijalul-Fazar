import type { Metadata } from "next";
import { PendingLink } from "@/components/ui/PendingButton";
import { redirect } from "next/navigation";
import { toBanglaDigits } from "@/lib/date";
import { PendingButton } from "@/components/ui/PendingButton";
import { getMosqueAdminAuthState } from "@/lib/mosque-admin/auth.server";
import { fetchOwnMosques } from "@/lib/mosque-admin/data.server";
import { fetchPhase3Aggregates } from "@/lib/phase3.server";
import { MosqueQrCard } from "@/components/ui/MosqueQrCard";
import { updateMosqueInfoAction } from "./actions";

export const metadata: Metadata = {
  title: "Mosque Admin | রিজালুল ফজর",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function MosqueAdminPage() {
  const auth = await getMosqueAdminAuthState();
  if (auth.status === "anonymous") {
    redirect("/mosque-admin/login");
  }
  if (auth.status === "denied") {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
        <h1 className="text-2xl font-bold">প্রবেশাধিকার নেই</h1>
        <p className="mt-2 text-slate-700">
          এই অ্যাকাউন্টটি কোনো মসজিদের সংগঠক হিসেবে আমন্ত্রিত নয়। কোনো তথ্য দেখানো হচ্ছে না। আমন্ত্রণের
          email দিয়ে login করেছেন কি না দেখুন।
        </p>
      </section>
    );
  }

  const [mosques, phase3] = await Promise.all([
    fetchOwnMosques(auth.mosqueIds),
    fetchPhase3Aggregates(),
  ]);
  const qrByMosqueId = new Map(phase3.qrByMosque.map((row) => [row.mosqueId, row]));

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Mosque Admin</h1>
        <p className="mt-1 text-slate-600">
          {auth.email}
          {auth.status === "super-admin" ? " · Super Admin হিসেবে সব যাচাইকৃত মসজিদ" : ""}
        </p>
        <p className="mt-1 text-sm text-slate-600">
          এখানে শুধু সমষ্টিগত হিসাব দেখানো হয়। শিশুদের ব্যক্তিগত তথ্য কখনো দেখানো হয় না।
        </p>
      </header>

      {mosques.length === 0 ? (
        <p className="text-slate-600">আপনার দায়িত্বে কোনো মসজিদ পাওয়া যায়নি।</p>
      ) : (
        mosques.map((mosque) => (
          <section
            key={mosque.id}
            aria-label={mosque.name_bn}
            className="space-y-4 rounded-2xl border bg-white p-5"
          >
            <div>
              <h2 className="text-2xl font-bold">{mosque.name_bn}</h2>
              <p className="text-sm text-slate-600">
                {mosque.area_label_bn ?? ""} · {mosque.district_code}/{mosque.upazila_code} ·{" "}
                {mosque.verification_status === "verified" ? "যাচাইকৃত" : "যাচাই বাকি"}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["এই মসজিদের অঙ্গীকার", mosque.stats.mosquePledges],
                ["শিশু অঙ্গীকার (শুধু সংখ্যা)", mosque.stats.childPledges],
                ["আজকের চেক-ইন, এই মসজিদ (self-reported)", mosque.stats.todayMosqueCheckins],
                ["আজকের চেক-ইন, পুরো জেলা (self-reported)", mosque.stats.todayDistrictCheckins],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border bg-slate-50 p-3">
                  <p className="text-sm text-slate-600">{label}</p>
                  <p className="text-2xl font-bold">{toBanglaDigits(Number(value))}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <PendingLink
                href={`/fajrkit?mosque=${encodeURIComponent(mosque.name_bn)}`}
                className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 text-white"
              >
                FajrKit পোস্টার ও হাজিরা খাতা
              </PendingLink>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border bg-slate-50 p-3">
                <p className="text-sm text-slate-600">QR চেক-ইন আজ (self-reported, যাচাইকৃত নয়)</p>
                <p className="text-2xl font-bold">
                  {phase3.qrTotal === null
                    ? "—"
                    : toBanglaDigits(qrByMosqueId.get(mosque.id)?.today ?? 0)}
                </p>
              </div>
              <div className="rounded-xl border bg-slate-50 p-3">
                <p className="text-sm text-slate-600">QR চেক-ইন মোট (self-reported, যাচাইকৃত নয়)</p>
                <p className="text-2xl font-bold">
                  {phase3.qrTotal === null
                    ? "—"
                    : toBanglaDigits(qrByMosqueId.get(mosque.id)?.total ?? 0)}
                </p>
              </div>
            </div>

            <MosqueQrCard mosqueNameBn={mosque.name_bn} slug={mosque.slug} />

            <form action={updateMosqueInfoAction} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={mosque.id} />
              <label className="block">
                <span className="text-sm font-medium">মসজিদের নাম</span>
                <input
                  name="name_bn"
                  defaultValue={mosque.name_bn}
                  maxLength={120}
                  required
                  className="mt-1 min-h-11 w-full rounded-xl border px-3"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium">এলাকা</span>
                <input
                  name="area_label_bn"
                  defaultValue={mosque.area_label_bn ?? ""}
                  maxLength={160}
                  className="mt-1 min-h-11 w-full rounded-xl border px-3"
                />
              </label>
              <PendingButton className="min-h-11 rounded-xl border px-4 sm:col-span-2">
                তথ্য হালনাগাদ করুন
              </PendingButton>
            </form>
          </section>
        ))
      )}
    </div>
  );
}
