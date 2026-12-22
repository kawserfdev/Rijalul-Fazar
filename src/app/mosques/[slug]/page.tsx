import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass } from "@/components/ui/design";
import { districtNameBn } from "@/lib/districts";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SuggestEditClient } from "./SuggestEditClient";
import { Icon } from "@/components/ui/Icon";

export const dynamic = "force-dynamic";

async function fetchMosque(slug: string) {
  if (getFeatureMode() !== "supabase") return null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("public_mosques")
      .select(
        "id,slug,name_bn,name_en,district_code,upazila_code,area_label_bn,verification_status"
      )
      .eq("slug", slug)
      .eq("verification_status", "verified")
      .maybeSingle();
    if (!data) return null;
    // Jamaat time lives on the base table; read it server-side, degrade honestly.
    let jamaatTime: string | null = null;
    try {
      const { createAdminClient } = await import("@/lib/admin/data.server");
      const { data: row } = await createAdminClient()
        .from("mosques")
        .select("fajr_jamaat_time,is_active")
        .eq("id", data.id)
        .maybeSingle();
      if (row && row.is_active === false) return null;
      jamaatTime = row?.fajr_jamaat_time ?? null;
    } catch {
      jamaatTime = null;
    }
    return { ...data, jamaatTime };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const mosque = await fetchMosque(slug);
  return {
    title: mosque ? `${mosque.name_bn} | রিজালুল ফজর` : "মসজিদ | রিজালুল ফজর",
    description: "যাচাইকৃত মসজিদের তথ্য ও ফজর জামাতের সময়।",
  };
}

export default async function MosqueDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const mosque = await fetchMosque(slug);
  if (!mosque) notFound();

  const place = [mosque.area_label_bn, districtNameBn(mosque.district_code)]
    .filter(Boolean)
    .join(", ");
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${mosque.name_bn} ${place}`
  )}`;
  const todayBn = new Intl.DateTimeFormat("bn-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(new Date());
  const amenities = [
    { icon: "water_drop", label: "অজুখানা" },
    { icon: "meeting_room", label: "মহিলাদের নামাজের ব্যবস্থা" },
    { icon: "local_parking", label: "পার্কিং" },
    { icon: "family_restroom", label: "শিশু-বান্ধব পরিবেশ" },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* 5.1 breadcrumb */}
      <p className="flex flex-wrap items-center gap-1 text-sm text-text-muted">
        <PendingLink href="/" className="inline-flex min-h-11 items-center gap-1 underline">
          <Icon name="home" size={18} /> হোম
        </PendingLink>
        <Icon name="chevron_right" size={16} />
        <PendingLink href="/mosques" className="inline-flex min-h-11 items-center gap-1 underline">
          <Icon name="mosque" size={18} /> মসজিদ তালিকা
        </PendingLink>
        <Icon name="chevron_right" size={16} />
        <span className="font-semibold text-emerald-deep">{mosque.name_bn}</span>
      </p>

      {/* Hero card: icon/pattern placeholder, never a fabricated photo */}
      <section className="overflow-hidden rounded-card border border-border-sage bg-white shadow-card">
        <div className="flex flex-col items-start gap-6 p-5 sm:p-6 md:flex-row">
          <div className="relative flex h-44 w-full shrink-0 items-center justify-center rounded-xl border border-border-sage bg-emerald-deep text-white md:w-56">
            <span aria-hidden="true" className="absolute left-3 top-3 text-white/30">
              <Icon name="nights_stay" size={26} filled />
            </span>
            <Icon name="mosque" size={72} filled />
          </div>
          <div className="flex w-full flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-emerald-deep sm:text-3xl">{mosque.name_bn}</h1>
              <Badge kind="verified">যাচাইকৃত (Verified)</Badge>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border-sage bg-sage px-3 py-1 text-xs font-semibold text-emerald-deep">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-deep" />
                সক্রিয়
              </span>
            </div>
            {mosque.name_en ? <p className="text-text-muted">{mosque.name_en}</p> : null}
            <p className="flex items-center gap-1 leading-[1.7]">
              <Icon name="location_on" size={20} className="shrink-0 text-emerald-deep" filled />
              {place}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <PendingLink href={mapsHref} className={buttonClass("secondary")}>
                <Icon name="directions" size={20} /> দিকনির্দেশনা দেখুন
              </PendingLink>
            </div>
            <SuggestEditClient slug={mosque.slug} />
          </div>
        </div>
      </section>

      {/* আজকের ফজরের সময়সূচি */}
      <section className="rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-deep">
            <Icon name="schedule" size={24} /> আজকের ফজরের সময়সূচি
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full border border-border-sage bg-sage px-3 py-1 text-xs font-semibold text-emerald-deep">
            <Icon name="calendar_month" size={16} /> {todayBn}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border-sage bg-sage p-4 text-center">
            <p className="flex items-center justify-center gap-1 text-sm font-semibold text-text-muted">
              <Icon name="notifications_active" size={18} /> ফজর আজান
            </p>
            <p className="mt-1 text-lg font-bold text-ink">তথ্য এখনো পৌঁছায়নি</p>
          </div>
          <div className="rounded-xl border border-gold bg-cream p-4 text-center">
            <p className="flex items-center justify-center gap-1 text-sm font-semibold text-text-muted">
              <Icon name="groups" size={18} /> ফজর জামাত
            </p>
            {mosque.jamaatTime ? (
              <p className="mt-1 text-3xl font-bold text-emerald-deep">
                {mosque.jamaatTime.slice(0, 5)}
              </p>
            ) : (
              <p className="mt-1 text-lg font-bold text-ink">তথ্য এখনো পৌঁছায়নি</p>
            )}
          </div>
        </div>
        <p className="mt-3 flex items-start gap-1 text-sm leading-[1.7] text-text-muted">
          <Icon name="info" size={18} className="mt-0.5 shrink-0 text-emerald-deep" />
          সঠিক সময়ের জন্য মসজিদের স্থানীয় নোটিশ অনুসরণ করুন
          {mosque.jamaatTime
            ? "।"
            : " — জানা থাকলে ওপরে সংশোধনের অনুরোধে জানিয়ে দিন, সবার উপকার হবে।"}
        </p>
      </section>

      {/* সামগ্রিক অংশগ্রহণ সারাংশ — separate metrics, no invented numbers */}
      <section className="rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-deep">
          <Icon name="monitoring" size={24} /> সামগ্রিক অংশগ্রহণ সারাংশ (পৃথক তথ্য)
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border-sage bg-sage p-4">
            <p className="flex items-center gap-2 font-bold text-ink">
              <Icon name="how_to_reg" size={22} className="text-emerald-deep" />
              স্ব-প্রতিবেদিত চেক-ইন (Self-reported)
            </p>
            <p className="mt-1 text-sm leading-[1.7] text-text-muted">
              অ্যাপ ব্যবহারকারীদের স্বতঃস্ফূর্ত চেক-ইন। এই মসজিদের সংখ্যা এখনো প্রকাশের মতো যথেষ্ট নয়, তাই
              দেখানো হচ্ছে না।
            </p>
          </div>
          <div className="rounded-xl border border-border-sage bg-cream p-4">
            <p className="flex items-center gap-2 font-bold text-ink">
              <Icon name="verified_user" size={22} className="text-emerald-deep" filled />
              যাচাইকৃত মসজিদ উপস্থিতি (Verified)
            </p>
            <p className="mt-1 text-sm leading-[1.7] text-text-muted">
              মসজিদ আয়োজকের সামগ্রিক হিসাব — স্ব-প্রতিবেদিত চেক-ইনের সঙ্গে কখনো মেশানো হয় না। শিশুদের
              ব্যক্তিগত তথ্য কখনো প্রকাশ্যে নয়।
            </p>
          </div>
        </div>
      </section>

      {/* সচল সুবিধাসমূহ — unverified, labelled honestly */}
      <section className="rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-deep">
          <Icon name="checklist" size={24} /> সচল সুবিধাসমূহ (Amenities)
        </h2>
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {amenities.map((item) => (
            <li
              key={item.icon}
              className="flex items-center gap-3 rounded-xl border border-border-sage bg-sage p-4"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-deep">
                <Icon name={item.icon} size={22} />
              </span>
              <span className="leading-[1.7]">
                <span className="block font-semibold text-ink">{item.label}</span>
                <span className="block text-xs text-text-muted">তথ্য এখনো যাচাই হয়নি</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* মসজিদের ঘোষণা ও নোটিশ */}
      <section className="rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-deep">
            <Icon name="campaign" size={24} /> মসজিদের ঘোষণা ও নোটিশ
          </h2>
          <PendingLink
            href={`/fajrkit?mosque=${encodeURIComponent(mosque.name_bn)}`}
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-emerald-deep underline"
          >
            <Icon name="article" size={18} /> ফজরকিট দেখুন
          </PendingLink>
        </div>
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-border-sage bg-cream p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-deep">
            <Icon name="menu_book" size={22} />
          </span>
          <p className="leading-[1.7] text-text-muted">
            এই মসজিদের কোনো ঘোষণা এখনো এখানে প্রকাশিত হয়নি। নতুন ঘোষণা এলে মসজিদ কমিটির পক্ষ থেকে
            এখানেই দেখা যাবে, ইনশাআল্লাহ।
          </p>
        </div>
      </section>

      {/* অবস্থান ও ম্যাপ পিন — no fabricated coordinates */}
      <section className="rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-emerald-deep">
          <Icon name="pin_drop" size={24} /> অবস্থান ও ম্যাপ পিন
        </h2>
        <div className="relative mt-4 flex flex-col items-center gap-2 overflow-hidden rounded-xl border border-border-sage bg-sage p-6 text-center">
          <span aria-hidden="true" className="absolute right-4 top-3 text-emerald-deep/20">
            <Icon name="nights_stay" size={56} filled />
          </span>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-deep text-white">
            <Icon name="mosque" size={32} filled />
          </span>
          <p className="font-bold text-ink">{mosque.name_bn}</p>
          <p className="flex items-center gap-1 text-sm leading-[1.7] text-text-muted">
            <Icon name="location_on" size={18} className="text-emerald-deep" filled /> {place}
          </p>
          <p className="flex items-center gap-1 text-xs leading-[1.7] text-text-muted">
            <Icon name="info" size={16} /> সঠিক ম্যাপ পিন এখনো যাচাই হয়নি, তাই স্থানাঙ্ক দেখানো হয় না।
          </p>
          <PendingLink href={mapsHref} className={buttonClass("secondary", "mt-2")}>
            <Icon name="map" size={20} /> বড় ম্যাপে দেখুন
            <Icon name="arrow_forward" size={18} />
          </PendingLink>
        </div>
      </section>

      {/* মসজিদ ভেরিফিকেশন */}
      <section className="flex items-start gap-3 rounded-card border border-gold bg-cream p-5 sm:p-6">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-emerald-deep">
          <Icon name="verified_user" size={24} filled />
        </span>
        <div>
          <h2 className="text-lg font-bold text-emerald-deep">মসজিদ ভেরিফিকেশন</h2>
          <p className="mt-1 leading-[1.7]">
            আপনার এলাকার কোনো অযাচাইকৃত বা মূল্যায়নাধীন মসজিদকে যাচাইকৃত ব্যাজ দিতে কমিটির পক্ষ থেকে আবেদন
            করুন। আয়োজকের যোগাযোগ কখনো প্রকাশ্যে নয়।
          </p>
          <PendingLink href="/mosques#add-mosque" className={buttonClass("gold", "mt-3")}>
            <Icon name="how_to_reg" size={20} /> মসজিদ ভেরিফিকেশনের আবেদন করুন
            <Icon name="arrow_forward" size={18} />
          </PendingLink>
        </div>
      </section>

      {/* এই মসজিদে ৪০ দিনের প্রতিজ্ঞা */}
      <section className="rounded-card bg-emerald-deep p-5 text-white sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Icon name="event_available" size={24} /> এই মসজিদে ৪০ দিনের প্রতিজ্ঞা
        </h2>
        <p className="mt-1 leading-[1.7]">
          {mosque.name_bn}কে আপনার স্থানীয় মসজিদ হিসেবে নির্বাচন করে ৪০ দিনের ফজর প্রতিজ্ঞা শুরু করুন।
          বাবা-মা, সন্তান আর প্রিয়জনকে নিয়ে ভোরের পথে হাঁটুন — ছোট শিশুদের অভিভাবকের সঙ্গে আনুন।
        </p>
        <PendingLink href="/pledge" className={buttonClass("gold", "mt-4")}>
          <Icon name="event_available" size={20} /> এই মসজিদে ৪০ দিনের প্রতিজ্ঞা শুরু করুন
          <Icon name="arrow_forward" size={18} />
        </PendingLink>
      </section>
    </div>
  );
}
