import type { Metadata } from "next";
import { PendingLink } from "@/components/ui/PendingButton";
import { redirect } from "next/navigation";
import { toBanglaDigits } from "@/lib/date";
import { PendingButton } from "@/components/ui/PendingButton";
import { getMosqueAdminAuthState } from "@/lib/mosque-admin/auth.server";
import { fetchOwnMosques } from "@/lib/mosque-admin/data.server";
import { fetchPhase3Aggregates } from "@/lib/phase3.server";
import { fetchLatestCampaign } from "@/lib/admin/phase2.server";
import { MosqueQrCard } from "@/components/ui/MosqueQrCard";
import {
  createOwnVolunteerAction,
  removeOwnVolunteerAction,
  updateMosqueInfoAction,
} from "./actions";
import { VerifiedCheckinPanel } from "@/components/dashboard/VerifiedCheckinPanel";
import { dhakaTodayIso } from "@/lib/dashboard-functionality";
import {
  fetchDueAnnouncements,
  fetchTodayVerifiedCounts,
  fetchVolunteers,
} from "@/lib/dashboard-functionality.server";
import { Badge, buttonClass } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";
import { DISTRICTS } from "@/lib/districts";
import { suppressSmallCount } from "@/lib/admin/shaping";
import {
  AnnouncementBoard,
  CampaignCalendarView,
  DashboardSection,
  DashboardSidebar,
  DashboardSubNav,
  DashboardTable,
  DueAnnouncementsList,
  NoticeBanner,
  ReportExportCard,
  SevenDayChart,
  StatCard,
  dashboardInputClass,
  type DashboardNavItem,
} from "@/components/dashboard/Dashboard";

export const metadata: Metadata = {
  title: "Mosque Admin | রিজালুল ফজর",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function districtName(code: string): string {
  return DISTRICTS.find((d) => d.code === code)?.nameBn ?? code;
}

function suppressedLabel(value: number | null): string {
  return value === null ? "<৫ (গোপন)" : toBanglaDigits(value);
}

export default async function MosqueAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  const auth = await getMosqueAdminAuthState();
  if (auth.status === "anonymous") {
    redirect("/mosque-admin/login");
  }
  if (auth.status === "denied") {
    return (
      <section className="mx-auto max-w-xl rounded-[24px] border border-pending-border bg-pending-bg p-6 text-center shadow-card">
        <Icon name="shield_person" size={40} className="text-pending-ink" />
        <h1 className="mt-2 text-2xl font-bold">প্রবেশাধিকার নেই</h1>
        <p className="mt-2 leading-[1.7] text-text-muted">
          এই অ্যাকাউন্টটি কোনো মসজিদের সংগঠক হিসেবে আমন্ত্রিত নয়। কোনো তথ্য দেখানো হচ্ছে না। আমন্ত্রণের
          email দিয়ে login করেছেন কি না দেখুন।
        </p>
      </section>
    );
  }

  const [mosques, phase3, campaign, dueAnnouncements, volunteers] = await Promise.all([
    fetchOwnMosques(auth.mosqueIds),
    fetchPhase3Aggregates(),
    fetchLatestCampaign(),
    fetchDueAnnouncements(),
    fetchVolunteers(auth.mosqueIds),
  ]);
  const todayCountsByMosque = new Map(
    await Promise.all(
      mosques.map(async (mosque) => [mosque.id, await fetchTodayVerifiedCounts(mosque.id)] as const)
    )
  );
  const mosqueNameById = new Map(mosques.map((m) => [m.id, m.name_bn]));
  const qrByMosqueId = new Map(phase3.qrByMosque.map((row) => [row.mosqueId, row]));
  const first = mosques[0];

  const navItems: DashboardNavItem[] = [
    { href: "#overview", icon: "dashboard", label: "ড্যাশবোর্ড" },
    ...(first
      ? [
          { href: `#profile-${first.id}`, icon: "settings", label: "মসজিদ প্রোফাইল" },
          { href: `#chart-${first.id}`, icon: "fact_check", label: "কাতার লগ" },
          { href: `#qr-${first.id}`, icon: "qr_code_2", label: "QR ও প্রিন্ট" },
          { href: `#moderation-${first.id}`, icon: "shield_person", label: "মডারেশন" },
        ]
      : []),
    { href: "#announcement", icon: "campaign", label: "ঘোষণা" },
    { href: "#calendar", icon: "calendar_month", label: "ক্যালেন্ডার ও স্বেচ্ছাসেবী" },
    { href: first ? `#report-${first.id}` : "#announcement", icon: "summarize", label: "প্রতিবেদন" },
    { href: "/fajrkit", icon: "print", label: "ফজরকিট" },
  ];

  return (
    <div className="space-y-6">
      <DashboardSubNav items={navItems} ariaLabel="আয়োজক ড্যাশবোর্ড বিভাগ" />
      <NoticeBanner code={notice} />

      <header id="overview" className="scroll-mt-24">
        {first ? (
          <Badge kind="verified">
            <Icon name="mosque" size={14} />
            {first.name_bn}
            {first.area_label_bn ? `, ${first.area_label_bn}` : ""}
          </Badge>
        ) : null}
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[28px] font-bold leading-[38px] text-emerald-deep sm:text-[40px] sm:leading-[52px]">
              মসজিদ আয়োজক ড্যাশবোর্ড (Organizer Dashboard)
            </h1>
            <p className="mt-1 leading-[1.7] text-text-muted">
              আপনার মসজিদের মানুষগুলোকে ফজরে জাগিয়ে তোলার এই দায়িত্ব আল্লাহ কবুল করুন। হিসাব সমষ্টিগত ও সৎ
              — QR স্ক্যান যাচাইকৃত হাজিরা নয়। এখানে শুধু সমষ্টিগত হিসাব দেখানো হয়; শিশুদের ব্যক্তিগত তথ্য
              কখনো দেখানো হয় না।
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-text-muted">
              <Badge kind="verified">
                <Icon name="verified" size={14} /> যাচাইকৃত আয়োজক
              </Badge>
              {auth.email}
              {auth.status === "super-admin" ? " · Super Admin হিসেবে সব যাচাইকৃত মসজিদ" : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <PendingLink href="/checkin" className={buttonClass("primary")}>
              <Icon name="qr_code_scanner" size={18} />
              চেক-ইন পৃষ্ঠা
            </PendingLink>
            <PendingLink href="/fajrkit" className={buttonClass("secondary")}>
              <Icon name="download" size={18} />
              ফজরকিট / রিপোর্ট
            </PendingLink>
          </div>
        </div>
      </header>

      <DashboardSection
        id="announcement"
        icon="campaign"
        title="মসজিদ ঘোষণা বোর্ড (Mosque Announcements)"
        subtitle="কেন্দ্রীয় ক্যাম্পেইন ঘোষণা — প্রকাশ ও সম্পাদনা Super Admin করেন।"
      >
        <div className="space-y-4">
          <AnnouncementBoard campaign={campaign} />
          <DueAnnouncementsList announcements={dueAnnouncements} />
        </div>
      </DashboardSection>

      <DashboardSection
        id="calendar"
        icon="calendar_month"
        title="ক্যাম্পেইন ক্যালেন্ডার ও স্বেচ্ছাসেবী (Campaign Calendar & Volunteers)"
        subtitle="ক্যালেন্ডার ক্যাম্পেইনের তারিখ থেকে তৈরি। স্বেচ্ছাসেবীর যোগাযোগ ব্যক্তিগত — শুধু এই প্যানেলে দেখা যায়।"
      >
        <CampaignCalendarView campaign={campaign} todayIso={dhakaTodayIso()} />
        <h3 className="mt-6 flex items-center gap-2 text-lg font-bold text-emerald-deep">
          <Icon name="volunteer_activism" size={22} />
          আমার মসজিদের স্বেচ্ছাসেবী
        </h3>
        {!volunteers.available ? (
          <p className="mt-3 rounded-button border border-pending-border bg-pending-bg p-3 text-sm leading-[1.7] text-pending-ink">
            এই সুবিধার ডাটাবেস migration এখনো চালানো হয়নি — তালিকা সংরক্ষণ হবে না। Migration চালালে
            এটি কাজ করবে, ইনশাআল্লাহ।
          </p>
        ) : null}
        {volunteers.volunteers.length === 0 ? (
          <p className="mt-3 text-text-muted">কোনো স্বেচ্ছাসেবী তালিকাভুক্ত নেই।</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {volunteers.volunteers.map((volunteer) => (
              <li
                key={volunteer.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border-sage bg-sage p-3"
              >
                <span className="text-sm">
                  <span className="font-semibold">{volunteer.name}</span> · {volunteer.role_label}
                  {volunteer.mosque_id
                    ? ` · ${mosqueNameById.get(volunteer.mosque_id) ?? "মসজিদ"}`
                    : ""}
                  {volunteer.contact_private ? (
                    <span className="text-text-muted">
                      {" "}
                      · যোগাযোগ (ব্যক্তিগত): {volunteer.contact_private}
                    </span>
                  ) : null}
                </span>
                <form action={removeOwnVolunteerAction}>
                  <input type="hidden" name="id" value={volunteer.id} />
                  <PendingButton className={buttonClass("secondary")}>সরান</PendingButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        {first ? (
          <form
            action={createOwnVolunteerAction}
            className="mt-5 flex flex-wrap gap-2 border-t border-border-sage pt-5"
          >
            <input
              name="name"
              required
              maxLength={120}
              placeholder="স্বেচ্ছাসেবীর নাম"
              className={`${dashboardInputClass} min-w-48 flex-1`}
            />
            <input
              name="role_label"
              required
              maxLength={80}
              placeholder="ভূমিকা (যেমন: জাগরণ দল)"
              className={`${dashboardInputClass} min-w-48 flex-1`}
            />
            <input
              name="contact_private"
              maxLength={120}
              placeholder="যোগাযোগ (ব্যক্তিগত, ঐচ্ছিক)"
              className={`${dashboardInputClass} min-w-48 flex-1`}
            />
            <select
              name="mosque_id"
              className="min-h-11 rounded-button border border-border-sage bg-white px-3"
              aria-label="মসজিদ"
              defaultValue={first.id}
            >
              {mosques.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name_bn}
                </option>
              ))}
            </select>
            <PendingButton className={buttonClass("gold")}>
              <Icon name="person_add" size={18} />
              স্বেচ্ছাসেবী যোগ করুন
            </PendingButton>
          </form>
        ) : null}
      </DashboardSection>

      {mosques.length === 0 ? (
        <p className="rounded-[24px] border border-border-sage bg-white p-6 text-text-muted shadow-card">
          আপনার দায়িত্বে কোনো মসজিদ পাওয়া যায়নি।
        </p>
      ) : (
        mosques.map((mosque) => {
          const sidebarItems: DashboardNavItem[] = [
            { href: `#mosque-${mosque.id}`, icon: "dashboard", label: "ড্যাশবোর্ড ওভারভিউ" },
            { href: `#profile-${mosque.id}`, icon: "settings", label: "মসজিদ প্রোফাইল ও সময়" },
            { href: `#chart-${mosque.id}`, icon: "fact_check", label: "উপস্থিতি ও কাতার লগ" },
            { href: `#qr-${mosque.id}`, icon: "qr_code_2", label: "QR কোড ও প্রিন্ট" },
            {
              href: `#verified-${mosque.id}`,
              icon: "qr_code_scanner",
              label: "QR স্ক্যান ও যাচাইকৃত হাজিরা",
            },
            { href: `#moderation-${mosque.id}`, icon: "shield_person", label: "মডারেশন ও অনুমোদন" },
            { href: "#announcement", icon: "campaign", label: "নোটিশ ও ঘোষণা" },
            { href: `#report-${mosque.id}`, icon: "summarize", label: "প্রতিবেদন ও এক্সপোর্ট" },
          ];
          return (
            <section
              key={mosque.id}
              id={`mosque-${mosque.id}`}
              aria-label={mosque.name_bn}
              className="grid scroll-mt-24 items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]"
            >
              <DashboardSidebar
                eyebrow="মসজিদ কার্যালয়"
                title={mosque.name_bn}
                role={mosque.slug.toUpperCase()}
                items={sidebarItems}
                ariaLabel={`${mosque.name_bn} বিভাগ`}
              />

              <div className="min-w-0 space-y-6">
                <div>
                  <h2 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-emerald-deep">
                    <Icon name="mosque" size={28} />
                    {mosque.name_bn}
                    {mosque.verification_status === "verified" ? (
                      <Badge kind="verified">
                        <Icon name="verified" size={14} /> যাচাইকৃত মসজিদ
                      </Badge>
                    ) : (
                      <Badge kind="pending">যাচাই বাকি</Badge>
                    )}
                  </h2>
                  <p className="mt-1 text-sm text-text-muted">
                    {mosque.area_label_bn ?? ""} · {districtName(mosque.district_code)}/
                    {mosque.upazila_code}
                    {mosque.fajr_jamaat_time
                      ? ` · ফজর জামাত ${toBanglaDigits(mosque.fajr_jamaat_time.slice(0, 5))}`
                      : ""}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                  <StatCard
                    icon="group"
                    label="এই মসজিদের অঙ্গীকার"
                    value={toBanglaDigits(mosque.stats.mosquePledges)}
                    note="সক্রিয় ৪০ দিনের প্রতিজ্ঞা (সমষ্টিগত)"
                  />
                  <StatCard
                    icon="child_care"
                    label="শিশু অঙ্গীকার (শুধু সংখ্যা)"
                    value={suppressedLabel(suppressSmallCount(mosque.stats.childPledges))}
                    note="ব্যক্তিগত শিশু তথ্য কখনো দেখানো হয় না"
                  />
                  <StatCard
                    icon="fact_check"
                    label="আজকের চেক-ইন, এই মসজিদ"
                    value={toBanglaDigits(mosque.stats.todayMosqueCheckins)}
                    note="স্ব-প্রতিবেদিত, যাচাইকৃত হাজিরা নয়"
                  />
                  <StatCard
                    icon="verified"
                    label="আজকের যাচাইকৃত হাজিরা"
                    value={
                      mosque.todayVerifiedAttendance === null
                        ? "—"
                        : suppressedLabel(suppressSmallCount(mosque.todayVerifiedAttendance))
                    }
                    note={
                      mosque.todayVerifiedAttendance === null
                        ? "migration বাকি — হিসাব পাওয়া যাচ্ছে না"
                        : "আপনার নিশ্চিত করা সমষ্টিগত হিসাব; স্ব-প্রতিবেদিত থেকে আলাদা"
                    }
                  />
                  <StatCard
                    icon="map"
                    label="আজকের চেক-ইন, পুরো জেলা"
                    value={toBanglaDigits(mosque.stats.todayDistrictCheckins)}
                    note="স্ব-প্রতিবেদিত (self-reported)"
                  />
                </div>

                <div className="grid items-start gap-6 xl:grid-cols-3">
                  <DashboardSection
                    id={`chart-${mosque.id}`}
                    icon="fact_check"
                    title="গত ৭ দিনের ফজর উপস্থিতি (7-Day Attendance)"
                    subtitle="আসল সমষ্টিগত হিসাব — যাচাইকৃত ও স্ব-প্রতিবেদিত আলাদা, ছোট সংখ্যা গোপন।"
                    className="xl:col-span-2"
                  >
                    <SevenDayChart points={mosque.sevenDay} />
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <StatCard
                        icon="qr_code_scanner"
                        label="QR চেক-ইন আজ"
                        value={
                          phase3.qrTotal === null
                            ? "—"
                            : toBanglaDigits(qrByMosqueId.get(mosque.id)?.today ?? 0)
                        }
                        note="স্ব-প্রতিবেদিত, যাচাইকৃত নয়"
                      />
                      <StatCard
                        icon="qr_code_2"
                        label="QR চেক-ইন মোট"
                        value={
                          phase3.qrTotal === null
                            ? "—"
                            : toBanglaDigits(qrByMosqueId.get(mosque.id)?.total ?? 0)
                        }
                        note="স্ব-প্রতিবেদিত, যাচাইকৃত নয়"
                      />
                    </div>
                  </DashboardSection>

                  <div id={`qr-${mosque.id}`} className="scroll-mt-24">
                    <MosqueQrCard mosqueNameBn={mosque.name_bn} slug={mosque.slug} />
                  </div>
                </div>

                <DashboardSection
                  id={`verified-${mosque.id}`}
                  icon="qr_code_scanner"
                  title="QR স্ক্যান ও যাচাইকৃত হাজিরা (Verified Attendance)"
                  subtitle="ক্যামেরা স্ক্যান বা হাতে কোড লিখে, সমষ্টিগত সংখ্যা নিশ্চিত করুন। স্ক্যান একাই যাচাইকৃত নয়।"
                >
                  <VerifiedCheckinPanel
                    mosqueId={mosque.id}
                    mosqueSlug={mosque.slug}
                    mosqueNameBn={mosque.name_bn}
                    todayIso={dhakaTodayIso()}
                    existing={todayCountsByMosque.get(mosque.id) ?? null}
                    available={mosque.todayVerifiedAttendance !== null}
                  />
                </DashboardSection>

                <div className="grid items-start gap-6 xl:grid-cols-3">
                  <DashboardSection
                    id={`moderation-${mosque.id}`}
                    icon="shield_person"
                    title="সক্রিয় প্রতিজ্ঞা ও নিরাপত্তা মডারেশন"
                    subtitle="গোপনীয়তা: নাম প্রদর্শিত নয়; শিশু অঙ্গীকার শুধু সমষ্টিগত সংখ্যায়।"
                    className="xl:col-span-2"
                  >
                    <p className="mb-4 flex items-start gap-2 rounded-button border border-border-sage bg-sage p-3 text-sm leading-[1.7]">
                      <Icon
                        name="child_care"
                        size={20}
                        className="mt-0.5 shrink-0 text-emerald-deep"
                      />
                      <span>
                        <span className="font-bold">শিশু গোপনীয়তা সুরক্ষা:</span> অভিভাবকের তত্ত্বাবধানে
                        থাকা শিশুদের কোনো ব্যক্তিগত তথ্য, সিরিয়াল বা লেবেল এখানে প্রদর্শিত হয় না।
                      </span>
                    </p>
                    <DashboardTable head={["বিভাগ / ক্যাটাগরি", "অঙ্গীকার (সমষ্টিগত)"]}>
                      {mosque.participantGroups.map((row) => (
                        <tr key={row.group} className="border-b border-border-sage last:border-0">
                          <td className="p-3 font-semibold text-emerald-deep">{row.label}</td>
                          <td className="p-3">{suppressedLabel(row.count)}</td>
                        </tr>
                      ))}
                    </DashboardTable>
                    <p className="mt-3 text-sm text-text-muted">
                      ৫-এর কম সংখ্যা গোপনীয়তার জন্য &lt;৫ হিসেবে দেখানো হয়।
                    </p>
                  </DashboardSection>

                  <DashboardSection
                    id={`report-${mosque.id}`}
                    icon="summarize"
                    title="রিপোর্ট এক্সপোর্ট (Export Reports)"
                    tone="cream"
                  >
                    <ReportExportCard
                      extraHref={`/fajrkit?mosque=${encodeURIComponent(mosque.name_bn)}`}
                      extraLabel="FajrKit পোস্টার ও হাজিরা খাতা"
                      extraIcon="print"
                    />
                  </DashboardSection>
                </div>

                <DashboardSection
                  id={`profile-${mosque.id}`}
                  icon="settings"
                  title="মসজিদ প্রোফাইল ও সময়সূচি"
                  subtitle="মসজিদের সঠিক তথ্য মুসল্লিদের জন্য হালনাগাদ রাখুন — এটিও এক বড় খেদমত। জামাতের সময় পরিবর্তন Super Admin করেন।"
                  action={
                    <PendingLink
                      href={`/mosques/${mosque.slug}`}
                      className={buttonClass("secondary")}
                    >
                      <Icon name="visibility" size={18} />
                      পাবলিক প্রোফাইল দেখুন
                    </PendingLink>
                  }
                >
                  <div className="mb-4 flex flex-wrap gap-2 text-sm text-text-muted">
                    <Badge
                      kind={mosque.verification_status === "verified" ? "verified" : "pending"}
                    >
                      {mosque.verification_status === "verified" ? "যাচাইকৃত মসজিদ" : "যাচাই বাকি"}
                    </Badge>
                    <span className="inline-flex items-center gap-1">
                      <Icon name="schedule" size={16} />
                      ফজর জামাত:{" "}
                      {mosque.fajr_jamaat_time
                        ? toBanglaDigits(mosque.fajr_jamaat_time.slice(0, 5))
                        : "এখনো নির্ধারিত নয়"}
                    </span>
                    <span>
                      {districtName(mosque.district_code)}/{mosque.upazila_code}
                    </span>
                  </div>
                  <form action={updateMosqueInfoAction} className="grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="id" value={mosque.id} />
                    <label className="block">
                      <span className="text-sm font-medium">মসজিদের বাংলা নাম</span>
                      <input
                        name="name_bn"
                        defaultValue={mosque.name_bn}
                        maxLength={120}
                        required
                        className={`${dashboardInputClass} mt-1`}
                      />
                    </label>
                    <label className="block">
                      <span className="text-sm font-medium">এলাকা ও ঠিকানা</span>
                      <input
                        name="area_label_bn"
                        defaultValue={mosque.area_label_bn ?? ""}
                        maxLength={160}
                        className={`${dashboardInputClass} mt-1`}
                      />
                    </label>
                    <PendingButton className={`${buttonClass("primary")} sm:col-span-2`}>
                      <Icon name="save" size={18} />
                      তথ্য সংরক্ষণ করুন
                    </PendingButton>
                  </form>
                </DashboardSection>
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
