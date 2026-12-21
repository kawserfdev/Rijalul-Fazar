import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminAuthState } from "@/lib/admin/auth.server";
import { fetchAdminDashboard } from "@/lib/admin/data.server";
import { toBanglaDigits } from "@/lib/date";
import { approveMosqueAction, rejectMosqueAction, togglePledgeModerationAction } from "./actions";

export const metadata: Metadata = {
  title: "Super Admin | রিজালুল ফজর",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const auth = await getAdminAuthState();
  if (auth.status === "anonymous") {
    redirect("/admin/login");
  }
  if (auth.status === "denied") {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
        <h1 className="text-2xl font-bold">প্রবেশাধিকার নেই</h1>
        <p className="mt-2 text-slate-700">
          এই অ্যাকাউন্টটি Super Admin তালিকায় নেই। কোনো তথ্য দেখানো হচ্ছে না।
        </p>
      </section>
    );
  }

  const data = await fetchAdminDashboard();

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Super Admin</h1>
        <p className="mt-1 text-slate-600">{auth.email}</p>
      </header>

      <section aria-label="সামগ্রিক হিসাব" className="grid gap-3 sm:grid-cols-3">
        {[
          ["মোট অঙ্গীকার", data.stats.totalPledges],
          ["আজকের চেক-ইন (self-reported)", data.stats.todayCheckins],
          ["যাচাইকৃত মসজিদ", data.stats.verifiedMosques],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border bg-white p-4">
            <p className="text-sm text-slate-600">{label}</p>
            <p className="text-3xl font-bold">{toBanglaDigits(Number(value))}</p>
          </div>
        ))}
      </section>
      <p className="text-sm text-slate-600">
        শিশু অঙ্গীকার (শুধু সমষ্টিগত সংখ্যা): {toBanglaDigits(data.childPledgeCount)} — ব্যক্তিগত শিশু তথ্য
        এখানে দেখানো হয় না।
      </p>

      <section aria-label="অপেক্ষমাণ মসজিদ">
        <h2 className="text-xl font-bold">
          অপেক্ষমাণ মসজিদ ({toBanglaDigits(data.pendingMosques.length)})
        </h2>
        {data.pendingMosques.length === 0 ? (
          <p className="mt-2 text-slate-600">কোনো অপেক্ষমাণ মসজিদ নেই।</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {data.pendingMosques.map((mosque) => (
              <li key={mosque.id} className="rounded-2xl border bg-white p-4">
                <p className="font-semibold">{mosque.name_bn}</p>
                <p className="text-sm text-slate-600">
                  {mosque.area_label_bn ?? ""} · {mosque.district_code}/{mosque.upazila_code}
                </p>
                <p className="text-sm text-slate-600">
                  সংগঠকের যোগাযোগ (গোপন): {mosque.organizer_contact ?? "পাওয়া যায়নি"}
                </p>
                <div className="mt-3 flex gap-2">
                  <form action={approveMosqueAction}>
                    <input type="hidden" name="id" value={mosque.id} />
                    <button className="min-h-11 rounded-xl bg-emerald-700 px-4 text-white">
                      অনুমোদন
                    </button>
                  </form>
                  <form action={rejectMosqueAction}>
                    <input type="hidden" name="id" value={mosque.id} />
                    <button className="min-h-11 rounded-xl bg-rose-700 px-4 text-white">
                      বাতিল
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="অঙ্গীকার moderation">
        <h2 className="text-xl font-bold">Pledge Wall moderation</h2>
        {data.wallRows.length === 0 ? (
          <p className="mt-2 text-slate-600">Wall-এ কোনো অঙ্গীকার নেই।</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {data.wallRows.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4"
              >
                <div>
                  <p className="font-semibold">
                    #{toBanglaDigits(row.serial_number)} · {row.display_label ?? "ফজরের পথিক"}
                  </p>
                  <p className="text-sm text-slate-600">
                    {row.district_code} · অবস্থা:{" "}
                    {row.moderation_status === "visible" ? "দৃশ্যমান" : "লুকানো"}
                  </p>
                </div>
                <form action={togglePledgeModerationAction}>
                  <input type="hidden" name="id" value={row.id} />
                  <input type="hidden" name="current" value={row.moderation_status} />
                  <button className="min-h-11 rounded-xl border px-4">
                    {row.moderation_status === "visible" ? "লুকাও" : "দেখাও"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
