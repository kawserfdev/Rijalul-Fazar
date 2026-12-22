import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminAuthState } from "@/lib/admin/auth.server";
import { fetchAdminDashboard } from "@/lib/admin/data.server";
import { toBanglaDigits } from "@/lib/date";
import { PendingButton, PendingLink } from "@/components/ui/PendingButton";
import { fetchLatestCampaign, fetchSponsors } from "@/lib/admin/phase2.server";
import { fetchPhase3Aggregates } from "@/lib/phase3.server";
import { QR_NOT_VERIFIED_BN } from "@/lib/phase3";
import { MosqueQrCard } from "@/components/ui/MosqueQrCard";
import { fetchVerifiedMosquesWithAdmins } from "@/lib/mosque-admin/data.server";
import {
  approveMosqueAction,
  createMosqueAction,
  createSponsorAction,
  deleteSponsorAction,
  saveCampaignAction,
  updateSponsorAction,
  inviteMosqueAdminAction,
  rejectMosqueAction,
  removeMosqueAdminAction,
  toggleMosqueActiveAction,
  togglePledgeModerationAction,
  updateMosqueAction,
} from "./actions";
import { DISTRICTS } from "@/lib/districts";
import { Badge, buttonClass } from "@/components/ui/design";
import { fetchModerationInbox } from "@/lib/moderation-inbox.server";
import { decideModerationAction } from "./actions";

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

  const [data, verifiedMosques, campaign, sponsors, phase3, inbox] = await Promise.all([
    fetchAdminDashboard(),
    fetchVerifiedMosquesWithAdmins(),
    fetchLatestCampaign(),
    fetchSponsors(false),
    fetchPhase3Aggregates(),
    fetchModerationInbox(),
  ]);
  const qrNameById = new Map(data.allMosques.map((m) => [m.id, m.name_bn]));

  return (
    <div className="space-y-8">
      <header>
        <Badge kind="gold">আমানতের দায়িত্ব</Badge>
        <h1 className="mt-2 text-3xl font-bold text-emerald-deep">Super Admin ড্যাশবোর্ড</h1>
        <p className="mt-1 leading-[1.7] text-text-muted">
          সমাজের এই ছোট্ট আমানত যত্নে রাখুন — প্রতিটি সিদ্ধান্তে মানুষের উপকার আর পরকালের জবাবদিহি। হিসাব
          সবসময় সৎ ও সমষ্টিগত।
        </p>
        <p className="mt-1 text-slate-600">{auth.email}</p>
      </header>

      <nav
        aria-label="ড্যাশবোর্ড বিভাগ"
        className="flex flex-wrap gap-2 rounded-card border border-border-sage bg-white p-3 shadow-card"
      >
        {(
          [
            ["#inbox", "মডারেশন ইনবক্স"],
            ["#pending", "অপেক্ষমাণ মসজিদ"],
            ["#mosques", "সব মসজিদ"],
            ["#invites", "সংগঠক আমন্ত্রণ"],
            ["#campaign", "ক্যাম্পেইন"],
            ["#sponsors", "পৃষ্ঠপোষক"],
            ["#qr", "QR ও জাগরণ"],
            ["#report", "রিপোর্ট"],
            ["#audit", "Audit log"],
          ] as const
        ).map(([href, label]) => (
          <PendingLink key={href} href={href} className={buttonClass("secondary")}>
            {label}
          </PendingLink>
        ))}
      </nav>
      <section aria-label="সামগ্রিক হিসাব" className="grid gap-3 sm:grid-cols-4">
        {[
          ["মোট অঙ্গীকার", data.stats.totalPledges],
          ["আজকের চেক-ইন (self-reported)", data.stats.todayCheckins],
          ["যাচাইকৃত মসজিদ", data.stats.verifiedMosques],
          ["অপেক্ষমাণ মসজিদ", data.stats.pendingMosques],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-card border border-border-sage bg-white p-4 shadow-card"
          >
            <p className="text-sm text-text-muted">{label}</p>
            <p className="text-3xl font-bold">{toBanglaDigits(Number(value))}</p>
          </div>
        ))}
      </section>
      <p className="text-sm text-slate-600">
        শিশু অঙ্গীকার (শুধু সমষ্টিগত সংখ্যা): {toBanglaDigits(data.childPledgeCount)} — ব্যক্তিগত শিশু তথ্য
        এখানে দেখানো হয় না।
      </p>

      <section
        id="inbox"
        aria-label="মডারেশন ইনবক্স"
        className="rounded-card border border-border-sage bg-white p-5 shadow-card"
      >
        <h2 className="text-xl font-bold text-emerald-deep">
          মডারেশন ইনবক্স{inbox ? ` (${toBanglaDigits(inbox.length)})` : ""}
        </h2>
        <p className="mt-1 text-sm leading-[1.7] text-text-muted">
          ওয়াল রিপোর্ট, মসজিদ সংশোধন প্রস্তাব ও নিরাপত্তা অভিযোগ — সবই অপেক্ষমাণ অবস্থায় আসে, কিছুই নিজে
          নিজে প্রকাশ হয় না। শিশুর ব্যক্তিগত তথ্য এখানে থাকে না।
        </p>
        {inbox === null ? (
          <p className="mt-3 text-text-muted">
            ইনবক্স এখন পাওয়া যাচ্ছে না (migration বাকি থাকতে পারে)।
          </p>
        ) : inbox.length === 0 ? (
          <p className="mt-3 text-text-muted">আলহামদুলিল্লাহ, ইনবক্স খালি — কোনো অপেক্ষমাণ বিষয় নেই।</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {inbox.map((item) => (
              <li
                key={`${item.table}-${item.id}`}
                className="rounded-button border border-border-sage bg-sage p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge kind="pending">{item.kindLabel}</Badge>
                  <span className="text-sm text-text-muted">{item.createdAt.slice(0, 10)}</span>
                </div>
                <p className="mt-2 font-semibold">{item.title}</p>
                <p className="mt-1 text-sm leading-[1.7]">{item.detail}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <form action={decideModerationAction}>
                    <input type="hidden" name="table" value={item.table} />
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="decision" value="reviewed" />
                    <PendingButton className={buttonClass("primary")}>
                      পর্যালোচনা সম্পন্ন
                    </PendingButton>
                  </form>
                  <form action={decideModerationAction}>
                    <input type="hidden" name="table" value={item.table} />
                    <input type="hidden" name="id" value={item.id} />
                    <input type="hidden" name="decision" value="dismissed" />
                    <PendingButton className={buttonClass("secondary")}>বাতিল করুন</PendingButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        id="qr"
        aria-label="জাগরণ শৃঙ্খল ও QR হিসাব"
        className="rounded-2xl border bg-white p-4"
      >
        <h2 className="text-xl font-bold">জাগরণ শৃঙ্খল ও মসজিদ QR</h2>
        <p className="mt-1 text-sm text-slate-600">
          {QR_NOT_VERIFIED_BN} আমন্ত্রণে কোনো নাম/নম্বর সংগ্রহ হয় না; শুধু সমষ্টিগত সংখ্যা।
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            ["তৈরি আমন্ত্রণ (মোট)", phase3.wakeUpInvitesGenerated],
            ["QR চেক-ইন আজ (self-reported)", phase3.qrToday],
            ["QR চেক-ইন মোট (self-reported)", phase3.qrTotal],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border bg-slate-50 p-3">
              <p className="text-sm text-slate-600">{label}</p>
              <p className="text-2xl font-bold">
                {value === null ? "—" : toBanglaDigits(Number(value))}
              </p>
            </div>
          ))}
        </div>
        {phase3.qrByMosque.length > 0 ? (
          <ul className="mt-3 space-y-1 text-sm text-slate-700">
            {phase3.qrByMosque.map((row) => (
              <li key={row.mosqueId}>
                {qrNameById.get(row.mosqueId) ?? "মসজিদ"}: আজ {toBanglaDigits(row.today)} · মোট{" "}
                {toBanglaDigits(row.total)} (self-reported)
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-slate-600">এখনো QR চেক-ইন recorded হয়নি।</p>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {data.allMosques
            .filter((m) => m.verification_status === "verified" && m.is_active)
            .map((m) => (
              <MosqueQrCard key={m.id} mosqueNameBn={m.name_bn} slug={m.slug} />
            ))}
        </div>
      </section>

      <section id="pending" aria-label="অপেক্ষমাণ মসজিদ">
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
                    <PendingButton className="min-h-11 rounded-xl bg-emerald-700 px-4 text-white">
                      অনুমোদন
                    </PendingButton>
                  </form>
                  <form action={rejectMosqueAction}>
                    <input type="hidden" name="id" value={mosque.id} />
                    <PendingButton className="min-h-11 rounded-xl bg-rose-700 px-4 text-white">
                      বাতিল
                    </PendingButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="invites" aria-label="মসজিদ সংগঠক আমন্ত্রণ">
        <h2 className="text-xl font-bold">Mosque Admin আমন্ত্রণ</h2>
        <p className="mt-1 text-sm text-slate-600">
          যাচাইকৃত মসজিদের সংগঠককে email দিয়ে আমন্ত্রণ জানান। তিনি ওই email দিয়ে /mosque-admin-এ login
          করবেন।
        </p>
        {verifiedMosques.length === 0 ? (
          <p className="mt-2 text-slate-600">কোনো যাচাইকৃত মসজিদ নেই।</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {verifiedMosques.map((mosque) => (
              <li key={mosque.id} className="rounded-2xl border bg-white p-4">
                <p className="font-semibold">{mosque.name_bn}</p>
                <p className="text-sm text-slate-600">
                  {mosque.area_label_bn ?? ""} · {mosque.district_code}/{mosque.upazila_code}
                </p>
                {mosque.admins.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-600">কোনো সংগঠক আমন্ত্রিত নেই।</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {mosque.admins.map((admin) => (
                      <li
                        key={admin.email}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="text-sm">{admin.email}</span>
                        <form action={removeMosqueAdminAction}>
                          <input type="hidden" name="mosque_id" value={mosque.id} />
                          <input type="hidden" name="email" value={admin.email} />
                          <PendingButton className="min-h-11 rounded-xl border px-3 text-sm">
                            বাতিল করুন
                          </PendingButton>
                        </form>
                      </li>
                    ))}
                  </ul>
                )}
                <form action={inviteMosqueAdminAction} className="mt-3 flex flex-wrap gap-2">
                  <input type="hidden" name="mosque_id" value={mosque.id} />
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="সংগঠকের email"
                    className="min-h-11 flex-1 rounded-xl border px-3"
                  />
                  <PendingButton className="min-h-11 rounded-xl bg-emerald-700 px-4 text-white">
                    আমন্ত্রণ জানান
                  </PendingButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="mosques" aria-label="সব মসজিদ">
        <h2 className="text-xl font-bold">সব মসজিদ ({toBanglaDigits(data.allMosques.length)})</h2>
        <ul className="mt-3 space-y-3">
          {data.allMosques.map((mosque) => (
            <li key={mosque.id} className="rounded-2xl border bg-white p-4">
              <p className="font-semibold">{mosque.name_bn}</p>
              <p className="text-sm text-slate-600">
                {mosque.district_code}/{mosque.upazila_code} · {mosque.verification_status} ·{" "}
                {mosque.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}
                {mosque.fajr_jamaat_time
                  ? ` · ফজর জামাত ${mosque.fajr_jamaat_time.slice(0, 5)}`
                  : ""}
              </p>
              <form action={updateMosqueAction} className="mt-3 flex flex-wrap gap-2">
                <input type="hidden" name="id" value={mosque.id} />
                <input
                  name="name_bn"
                  defaultValue={mosque.name_bn}
                  required
                  className="min-h-11 flex-1 rounded-xl border px-3"
                  aria-label="মসজিদের নাম"
                />
                <input
                  name="area_label_bn"
                  defaultValue={mosque.area_label_bn ?? ""}
                  placeholder="এলাকা"
                  className="min-h-11 flex-1 rounded-xl border px-3"
                  aria-label="এলাকা"
                />
                <input
                  type="time"
                  name="fajr_jamaat_time"
                  defaultValue={mosque.fajr_jamaat_time?.slice(0, 5) ?? ""}
                  className="min-h-11 rounded-xl border px-3"
                  aria-label="ফজর জামাতের সময়"
                />
                <PendingButton className="min-h-11 rounded-xl bg-emerald-700 px-4 text-white">
                  সংরক্ষণ
                </PendingButton>
              </form>
              <form action={toggleMosqueActiveAction} className="mt-2">
                <input type="hidden" name="id" value={mosque.id} />
                <input type="hidden" name="active" value={mosque.is_active ? "false" : "true"} />
                <PendingButton className="min-h-11 rounded-xl border px-4">
                  {mosque.is_active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}
                </PendingButton>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="add-mosque"
        aria-label="মসজিদ যোগ করুন"
        className="rounded-2xl border bg-white p-4"
      >
        <h2 className="text-xl font-bold">নিজে মসজিদ যোগ করুন</h2>
        <form action={createMosqueAction} className="mt-3 grid gap-2 sm:grid-cols-2">
          <input
            name="name_bn"
            required
            placeholder="মসজিদের নাম (বাংলা)"
            className="min-h-11 rounded-xl border px-3"
          />
          <input
            name="name_en"
            placeholder="Name in English (slug-এর জন্য)"
            className="min-h-11 rounded-xl border px-3"
          />
          <select
            name="district_code"
            required
            className="min-h-11 rounded-xl border px-3"
            aria-label="জেলা"
          >
            {DISTRICTS.map((d) => (
              <option key={d.code} value={d.code}>
                {d.nameBn}
              </option>
            ))}
          </select>
          <input
            name="upazila_code"
            required
            placeholder="upazila-code (ইংরেজি)"
            className="min-h-11 rounded-xl border px-3"
          />
          <input
            name="area_label_bn"
            placeholder="এলাকা / ঠিকানা"
            className="min-h-11 rounded-xl border px-3"
          />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="verified" defaultChecked /> যাচাইকৃত ও সক্রিয় হিসেবে যোগ করুন
          </label>
          <PendingButton className="min-h-11 rounded-xl bg-emerald-700 px-4 text-white">
            মসজিদ যোগ করুন
          </PendingButton>
        </form>
      </section>

      <section
        id="campaign"
        aria-label="ক্যাম্পেইন ব্যবস্থাপনা"
        className="rounded-2xl border bg-white p-4"
      >
        <h2 className="text-xl font-bold">ক্যাম্পেইন ব্যবস্থাপনা</h2>
        <p className="mt-1 text-sm text-slate-600">
          সক্রিয় থাকলে হোমপেজে দেখাবে। Migration চালানো না হলে সংরক্ষণ হবে না।
        </p>
        <form action={saveCampaignAction} className="mt-3 grid gap-2">
          <input
            name="title"
            required
            defaultValue={campaign?.title ?? ""}
            placeholder="ক্যাম্পেইনের শিরোনাম"
            className="min-h-11 rounded-xl border px-3"
          />
          <textarea
            name="announcement"
            defaultValue={campaign?.announcement ?? ""}
            placeholder="ঘোষণার লেখা"
            rows={3}
            className="rounded-xl border px-3 py-2"
          />
          <div className="flex flex-wrap gap-2">
            <input
              type="date"
              name="start_date"
              defaultValue={campaign?.start_date ?? ""}
              className="min-h-11 rounded-xl border px-3"
              aria-label="শুরুর তারিখ"
            />
            <input
              type="date"
              name="end_date"
              defaultValue={campaign?.end_date ?? ""}
              className="min-h-11 rounded-xl border px-3"
              aria-label="শেষের তারিখ"
            />
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="is_active"
                defaultChecked={campaign?.is_active ?? false}
              />
              সক্রিয় (হোমপেজে দেখাও)
            </label>
          </div>
          <PendingButton className="min-h-11 rounded-xl bg-emerald-700 px-4 text-white">
            ক্যাম্পেইন সংরক্ষণ
          </PendingButton>
        </form>
      </section>

      <section
        id="sponsors"
        aria-label="পৃষ্ঠপোষক ব্যবস্থাপনা"
        className="rounded-2xl border bg-white p-4"
      >
        <h2 className="text-xl font-bold">পৃষ্ঠপোষক ব্যবস্থাপনা</h2>
        <p className="mt-1 text-sm text-slate-600">
          সক্রিয় পৃষ্ঠপোষক /sponsors পৃষ্ঠায় স্বচ্ছভাবে দেখাবে; পরিমাণ ঐচ্ছিক।
        </p>
        {sponsors.length === 0 ? (
          <p className="mt-2 text-slate-600">কোনো পৃষ্ঠপোষক নেই।</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {sponsors.map((sponsor) => (
              <li key={sponsor.id} className="rounded-xl border p-3">
                <form action={updateSponsorAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={sponsor.id} />
                  <input
                    name="name"
                    required
                    defaultValue={sponsor.name}
                    className="min-h-11 flex-1 rounded-xl border px-3"
                    aria-label="পৃষ্ঠপোষকের নাম"
                  />
                  <input
                    name="note"
                    defaultValue={sponsor.note ?? ""}
                    placeholder="নোট"
                    className="min-h-11 flex-1 rounded-xl border px-3"
                    aria-label="নোট"
                  />
                  <input
                    name="amount_bdt"
                    inputMode="decimal"
                    defaultValue={sponsor.amount_bdt ?? ""}
                    placeholder="পরিমাণ (টাকা, ঐচ্ছিক)"
                    className="min-h-11 rounded-xl border px-3"
                    aria-label="পরিমাণ"
                  />
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" name="is_active" defaultChecked={sponsor.is_active} />
                    সক্রিয়
                  </label>
                  <PendingButton className="min-h-11 rounded-xl bg-emerald-700 px-4 text-white">
                    সংরক্ষণ
                  </PendingButton>
                </form>
                <form action={deleteSponsorAction} className="mt-2">
                  <input type="hidden" name="id" value={sponsor.id} />
                  <PendingButton className="min-h-11 rounded-xl border px-4">
                    মুছে ফেলুন
                  </PendingButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={createSponsorAction} className="mt-3 flex flex-wrap gap-2">
          <input
            name="name"
            required
            placeholder="নতুন পৃষ্ঠপোষকের নাম"
            className="min-h-11 flex-1 rounded-xl border px-3"
          />
          <input name="note" placeholder="নোট" className="min-h-11 flex-1 rounded-xl border px-3" />
          <input
            name="amount_bdt"
            inputMode="decimal"
            placeholder="পরিমাণ (টাকা, ঐচ্ছিক)"
            className="min-h-11 rounded-xl border px-3"
          />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="is_active" defaultChecked /> সক্রিয়
          </label>
          <PendingButton className="min-h-11 rounded-xl bg-emerald-700 px-4 text-white">
            পৃষ্ঠপোষক যোগ করুন
          </PendingButton>
        </form>
      </section>

      <section id="report" aria-label="রিপোর্ট" className="rounded-2xl border bg-white p-4">
        <h2 className="text-xl font-bold">রিপোর্ট (CSV)</h2>
        <p className="mt-1 text-sm text-slate-600">
          শুধু সমষ্টিগত হিসাব — ব্যক্তিগত শিশু তথ্য বা যোগাযোগ নেই; চেক-ইন self-reported লেবেলসহ।
        </p>
        <PendingLink
          href="/admin/report.csv"
          className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 text-white no-underline"
        >
          CSV রিপোর্ট download
        </PendingLink>
      </section>

      <section id="districts" aria-label="জেলাভিত্তিক হিসাব">
        <h2 className="text-xl font-bold">জেলাভিত্তিক হিসাব</h2>
        <p className="mt-1 text-sm text-slate-600">
          অঙ্গীকারে শিশু অন্তর্ভুক্ত নয়; চেক-ইন self-reported। ৫-এর কম সংখ্যা গোপনীয়তার জন্য দেখানো হয় না।
        </p>
        {data.districtStats.length === 0 ? (
          <p className="mt-2 text-slate-600">কোনো তথ্য নেই।</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-2xl border bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th className="p-3">জেলা</th>
                  <th className="p-3">অঙ্গীকার</th>
                  <th className="p-3">আজকের চেক-ইন</th>
                </tr>
              </thead>
              <tbody>
                {data.districtStats.map((row) => (
                  <tr key={row.district_code} className="border-b last:border-0">
                    <td className="p-3">{row.district_code}</td>
                    <td className="p-3">
                      {row.pledges === null ? "—" : toBanglaDigits(row.pledges)}
                    </td>
                    <td className="p-3">
                      {row.todayCheckins === null ? "—" : toBanglaDigits(row.todayCheckins)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="audit" aria-label="Audit log">
        <h2 className="text-xl font-bold">Audit log</h2>
        {data.auditLog.length === 0 ? (
          <p className="mt-2 text-slate-600">
            কোনো audit entry নেই (migration চালানো না হলে এখানে কিছু দেখাবে না)।
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.auditLog.map((entry, i) => (
              <li
                key={`${entry.created_at}-${i}`}
                className="rounded-xl border bg-white p-3 text-sm"
              >
                <span className="font-semibold">{entry.action}</span> · {entry.entity}/
                {entry.entity_id}
                <br />
                <span className="text-slate-600">
                  {entry.actor_email} ·{" "}
                  {new Date(entry.created_at).toLocaleString("bn-BD", { timeZone: "Asia/Dhaka" })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="wall" aria-label="অঙ্গীকার moderation">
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
                  <PendingButton className="min-h-11 rounded-xl border px-4">
                    {row.moderation_status === "visible" ? "লুকাও" : "দেখাও"}
                  </PendingButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
