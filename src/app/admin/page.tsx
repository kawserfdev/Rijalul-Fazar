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
  createAnnouncementAction,
  createMosqueAction,
  createSponsorAction,
  createVolunteerAction,
  deleteAnnouncementAction,
  deleteSponsorAction,
  removeVolunteerAction,
  saveCampaignAction,
  updateSponsorAction,
  uploadSponsorLogoAction,
  inviteMosqueAdminAction,
  rejectMosqueAction,
  removeMosqueAdminAction,
  toggleMosqueActiveAction,
  togglePledgeModerationAction,
  updateMosqueAction,
} from "./actions";
import { DISTRICTS } from "@/lib/districts";
import { Badge, buttonClass } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";
import { fetchModerationInbox } from "@/lib/moderation-inbox.server";
import { decideModerationAction } from "./actions";
import { suppressSmallCount } from "@/lib/admin/shaping";
import {
  AnnouncementBoard,
  CampaignCalendarView,
  DashboardSection,
  DashboardSidebar,
  DashboardSubNav,
  DashboardTable,
  NoticeBanner,
  ReportExportCard,
  SevenDayChart,
  StatCard,
  dashboardInputClass,
  type DashboardNavItem,
} from "@/components/dashboard/Dashboard";
import { PdfReportButton } from "@/components/dashboard/PdfReportButton";
import {
  buildPdfReportSections,
  dhakaTodayIso,
  isAnnouncementDue,
  isoToDhakaLocal,
} from "@/lib/dashboard-functionality";
import { fetchAllAnnouncements, fetchVolunteers } from "@/lib/dashboard-functionality.server";

export const metadata: Metadata = {
  title: "Super Admin | রিজালুল ফজর",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const NAV_ITEMS: DashboardNavItem[] = [
  { href: "#overview", icon: "monitoring", label: "কেন্দ্রীয় পরিসংখ্যান" },
  { href: "#pending", icon: "verified", label: "মসজিদ ভেরিফিকেশন" },
  { href: "#inbox", icon: "security", label: "সেফটি ও রিপোর্ট" },
  { href: "#sponsors", icon: "handshake", label: "স্পন্সর ম্যানেজার" },
  { href: "#campaign", icon: "campaign", label: "ঘোষণা বোর্ড" },
  { href: "#calendar", icon: "calendar_month", label: "ক্যালেন্ডার ও স্বেচ্ছাসেবী" },
  { href: "#qr", icon: "qr_code_2", label: "QR ও জাগরণ" },
  { href: "#mosques", icon: "mosque", label: "সব মসজিদ" },
  { href: "#invites", icon: "group", label: "সংগঠক আমন্ত্রণ" },
  { href: "#wall", icon: "fact_check", label: "অঙ্গীকার মডারেশন" },
  { href: "#report", icon: "summarize", label: "প্রতিবেদন" },
  { href: "#audit", icon: "history", label: "Audit log" },
];

function districtName(code: string): string {
  return DISTRICTS.find((d) => d.code === code)?.nameBn ?? code;
}

function suppressedLabel(value: number | null): string {
  return value === null ? "<৫ (গোপন)" : toBanglaDigits(value);
}

function verificationBadge(status: string) {
  if (status === "verified") return <Badge kind="verified" />;
  if (status === "pending") return <Badge kind="pending" />;
  return <Badge kind="unverified" />;
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const { notice } = await searchParams;
  const auth = await getAdminAuthState();
  if (auth.status === "anonymous") {
    redirect("/admin/login");
  }
  if (auth.status === "denied") {
    return (
      <section className="mx-auto max-w-xl rounded-[24px] border border-pending-border bg-pending-bg p-6 text-center shadow-card">
        <Icon name="shield_person" size={40} className="text-pending-ink" />
        <h1 className="mt-2 text-2xl font-bold">প্রবেশাধিকার নেই</h1>
        <p className="mt-2 leading-[1.7] text-text-muted">
          এই অ্যাকাউন্টটি Super Admin তালিকায় নেই। কোনো তথ্য দেখানো হচ্ছে না।
        </p>
      </section>
    );
  }

  const [data, verifiedMosques, campaign, sponsors, phase3, inbox, announcements, volunteers] =
    await Promise.all([
      fetchAdminDashboard(),
      fetchVerifiedMosquesWithAdmins(),
      fetchLatestCampaign(),
      fetchSponsors(false),
      fetchPhase3Aggregates(),
      fetchModerationInbox(),
      fetchAllAnnouncements(),
      fetchVolunteers(),
    ]);
  const mosqueNameById = new Map(data.allMosques.map((m) => [m.id, m.name_bn]));
  const qrNameById = new Map(data.allMosques.map((m) => [m.id, m.name_bn]));
  const unverifiedCount = data.allMosques.filter(
    (m) => m.verification_status === "unverified"
  ).length;
  const verifiedCount = data.allMosques.filter((m) => m.verification_status === "verified").length;
  const inboxKinds = inbox
    ? [...new Set(inbox.map((item) => item.kindLabel))].map((label) => ({
        label,
        count: inbox.filter((item) => item.kindLabel === label).length,
      }))
    : [];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <DashboardSidebar
        eyebrow="প্ল্যাটফর্ম প্রশাসন"
        title="কেন্দ্রীয় তদারকি প্যানেল"
        role="ROLE: SUPER_ADMIN"
        items={NAV_ITEMS}
        ariaLabel="Super Admin বিভাগ"
      />

      <div className="min-w-0 space-y-6">
        <header id="overview" className="scroll-mt-24">
          <p className="flex items-center gap-1 text-sm text-text-muted">
            অ্যাডমিন <Icon name="chevron_right" size={16} /> কেন্দ্রীয় পরিসংখ্যান ও হেলথ
          </p>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[28px] font-bold leading-[38px] text-emerald-deep sm:text-[40px] sm:leading-[52px]">
                কেন্দ্রীয় পরিসংখ্যান ও সিস্টেম হেলথ (Global Analytics &amp; Map Health)
              </h1>
              <p className="mt-1 leading-[1.7] text-text-muted">
                সমাজের এই ছোট্ট আমানত যত্নে রাখুন — প্রতিটি সিদ্ধান্তে মানুষের উপকার আর পরকালের জবাবদিহি।
                হিসাব সবসময় সৎ ও সমষ্টিগত; ব্যক্তিগত কোনো ডাটা ট্র্যাক করা হয় না।
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-text-muted">
                <Badge kind="gold">
                  <Icon name="verified_user" size={14} /> আমানত ও অডিট মোড
                </Badge>
                {auth.email}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <PendingLink href="#qr" className={buttonClass("primary")}>
                <Icon name="qr_code_scanner" size={18} />
                QR বিভাগ
              </PendingLink>
              <PendingLink href="/admin/report.csv" className={buttonClass("secondary")}>
                <Icon name="download" size={18} />
                রিপোর্ট (CSV)
              </PendingLink>
            </div>
          </div>
        </header>

        <DashboardSubNav items={NAV_ITEMS} ariaLabel="ড্যাশবোর্ড বিভাগ" />
        <NoticeBanner code={notice} />

        <section aria-label="সামগ্রিক হিসাব" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            icon="event_available"
            label="মোট অঙ্গীকার"
            value={toBanglaDigits(data.stats.totalPledges)}
            note={`শিশু অঙ্গীকার (শুধু সমষ্টিগত): ${suppressedLabel(suppressSmallCount(data.childPledgeCount))}`}
          />
          <StatCard
            icon="fact_check"
            label="আজকের চেক-ইন"
            value={toBanglaDigits(data.stats.todayCheckins)}
            note="স্ব-প্রতিবেদিত (self-reported), যাচাইকৃত হাজিরা নয়"
          />
          <StatCard
            icon="verified"
            label="আজকের মসজিদ-যাচাইকৃত হাজিরা"
            value={
              data.todayVerifiedAttendance === null
                ? "—"
                : suppressedLabel(suppressSmallCount(data.todayVerifiedAttendance))
            }
            note={
              data.todayVerifiedAttendance === null
                ? "migration বাকি — হিসাব এখনো পাওয়া যাচ্ছে না"
                : "মসজিদ আয়োজক নিশ্চিত করেছেন; স্ব-প্রতিবেদিত থেকে আলাদা"
            }
          />
          <StatCard
            icon="mosque"
            label="যাচাইকৃত ও সক্রিয় মসজিদ"
            value={toBanglaDigits(data.stats.verifiedMosques)}
            note={`মোট মসজিদ ${toBanglaDigits(data.allMosques.length)}টি`}
          />
          <StatCard
            icon="pending_actions"
            label="অপেক্ষমাণ মসজিদ (ভেরিফিকেশন কিউ)"
            value={toBanglaDigits(data.stats.pendingMosques)}
            note="যাচাই ছাড়া কোনো মসজিদ verified হয় না"
          />
        </section>

        <div className="grid items-start gap-6 xl:grid-cols-3">
          <DashboardSection
            icon="monitoring"
            title="গত ৭ দিনের ফজর চেক-ইন (7-Day Attendance)"
            subtitle="আসল সমষ্টিগত হিসাব — যাচাইকৃত ও স্ব-প্রতিবেদিত আলাদা, ছোট সংখ্যা গোপন।"
            className="xl:col-span-2"
          >
            <SevenDayChart points={data.sevenDay} />
          </DashboardSection>

          <div className="space-y-6">
            <DashboardSection
              id="report"
              icon="summarize"
              title="রিপোর্ট এক্সপোর্ট (Export Reports)"
              tone="cream"
            >
              <div className="space-y-3">
                <ReportExportCard csvHref="/admin/report.csv" />
                <PdfReportButton
                  sections={buildPdfReportSections({
                    generatedAtIso: new Date().toISOString(),
                    totalPledges: data.stats.totalPledges,
                    childPledgeCount: data.childPledgeCount,
                    todayCheckinsSelfReported: data.stats.todayCheckins,
                    todayVerifiedAttendance: data.todayVerifiedAttendance,
                    verifiedMosques: data.stats.verifiedMosques,
                    pendingMosques: data.stats.pendingMosques,
                    districtStats: data.districtStats,
                    mosques: data.allMosques,
                    districtName,
                  })}
                />
              </div>
            </DashboardSection>
            <DashboardSection icon="shield" title="Privacy ও সিস্টেম হেলথ" tone="cream">
              <ul className="space-y-2">
                {[
                  ["Rate Limiting", "সক্রিয়"],
                  ["Turnstile bot protection (write routes)", "সক্রিয়"],
                  ["থ্রেশহোল্ড সাপ্রেশন (<৫ জন)", "Privacy Active"],
                  ["Audit log entries", toBanglaDigits(data.auditLog.length)],
                ].map(([label, value]) => (
                  <li
                    key={label}
                    className="flex items-center justify-between gap-2 rounded-button border border-border-sage bg-white px-3 py-2 text-sm"
                  >
                    <span className="font-semibold">{label}</span>
                    <Badge kind="verified">
                      <Icon name="check" size={14} /> {value}
                    </Badge>
                  </li>
                ))}
              </ul>
            </DashboardSection>
          </div>
        </div>

        <DashboardSection
          id="districts"
          icon="map"
          title="জেলাভিত্তিক অংশগ্রহণ ও থ্রেশহোল্ড অডিট টেবিল"
          subtitle="অঙ্গীকারে শিশু অন্তর্ভুক্ত নয়; চেক-ইন স্ব-প্রতিবেদিত। ৫-এর কম সংখ্যা গোপনীয়তার জন্য দেখানো হয় না।"
        >
          {data.districtStats.length === 0 ? (
            <p className="text-text-muted">কোনো তথ্য নেই।</p>
          ) : (
            <DashboardTable
              head={[
                "বিভাগ / জেলা",
                "অঙ্গীকার (শিশু বাদে)",
                "আজকের স্ব-প্রতিবেদিত চেক-ইন",
                "সাপ্রেশন স্ট্যাটাস",
              ]}
            >
              {data.districtStats.map((row) => {
                const suppressed = row.pledges === null || row.todayCheckins === null;
                return (
                  <tr key={row.district_code} className="border-b border-border-sage last:border-0">
                    <td className="p-3 font-semibold text-emerald-deep">
                      {districtName(row.district_code)}
                    </td>
                    <td className="p-3">{suppressedLabel(row.pledges)}</td>
                    <td className="p-3">{suppressedLabel(row.todayCheckins)}</td>
                    <td className="p-3">
                      {suppressed ? (
                        <Badge kind="pending">থ্রেশহোল্ড সাপ্রেসড &lt;৫</Badge>
                      ) : (
                        <Badge kind="verified">প্রকাশিত</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </DashboardTable>
          )}
        </DashboardSection>

        <DashboardSection
          id="inbox"
          icon="shield"
          title={`নিরাপত্তা ও রিপোর্ট ইনবক্স (Safety Reports & Moderation)${inbox ? ` (${toBanglaDigits(inbox.length)})` : ""}`}
          subtitle="ওয়াল রিপোর্ট, মসজিদ সংশোধন প্রস্তাব ও নিরাপত্তা অভিযোগ — সবই অপেক্ষমাণ অবস্থায় আসে, কিছুই নিজে নিজে প্রকাশ হয় না। শিশুর ব্যক্তিগত তথ্য এখানে থাকে না।"
        >
          {inbox && inbox.length > 0 ? (
            <div className="mb-4 flex flex-wrap gap-2">
              <Badge kind="gold">সব রিপোর্ট ({toBanglaDigits(inbox.length)})</Badge>
              {inboxKinds.map((kind) => (
                <Badge key={kind.label} kind="pending">
                  {kind.label} ({toBanglaDigits(kind.count)})
                </Badge>
              ))}
            </div>
          ) : null}
          {inbox === null ? (
            <p className="text-text-muted">ইনবক্স এখন পাওয়া যাচ্ছে না (migration বাকি থাকতে পারে)।</p>
          ) : inbox.length === 0 ? (
            <p className="text-text-muted">আলহামদুলিল্লাহ, ইনবক্স খালি — কোনো অপেক্ষমাণ বিষয় নেই।</p>
          ) : (
            <ul className="space-y-3">
              {inbox.map((item) => (
                <li
                  key={`${item.table}-${item.id}`}
                  className="rounded-card border border-border-sage bg-sage p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge kind="pending">
                      <Icon name="security" size={14} /> {item.kindLabel}
                    </Badge>
                    <span className="text-sm text-text-muted">
                      {toBanglaDigits(item.createdAt.slice(0, 10))}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold">{item.title}</p>
                  <p className="mt-1 text-sm leading-[1.7]">{item.detail}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <form action={decideModerationAction}>
                      <input type="hidden" name="table" value={item.table} />
                      <input type="hidden" name="id" value={item.id} />
                      <input type="hidden" name="decision" value="reviewed" />
                      <PendingButton className={buttonClass("primary")}>
                        <Icon name="check" size={18} />
                        পর্যালোচনা সম্পন্ন
                      </PendingButton>
                    </form>
                    <form action={decideModerationAction}>
                      <input type="hidden" name="table" value={item.table} />
                      <input type="hidden" name="id" value={item.id} />
                      <input type="hidden" name="decision" value="dismissed" />
                      <PendingButton className={buttonClass("secondary")}>
                        <Icon name="block" size={18} />
                        বাতিল করুন
                      </PendingButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DashboardSection>

        <DashboardSection
          id="pending"
          icon="verified"
          title={`মসজিদ ভেরিফিকেশন প্যানেল (Mosque Verification Queue) (${toBanglaDigits(data.pendingMosques.length)})`}
          subtitle="নতুন মসজিদের আবেদন যাচাই করে সঠিক স্ট্যাটাস নির্ধারণ করুন।"
        >
          <div className="mb-4 flex flex-wrap gap-2">
            <Badge kind="pending">
              অপেক্ষমাণ (Pending • {toBanglaDigits(data.pendingMosques.length)})
            </Badge>
            <Badge kind="unverified">
              অযাচাইকৃত (Unverified • {toBanglaDigits(unverifiedCount)})
            </Badge>
            <Badge kind="verified">যাচাইকৃত (Verified • {toBanglaDigits(verifiedCount)})</Badge>
          </div>
          <p className="mb-4 flex items-start gap-2 rounded-button border border-pending-border bg-pending-bg p-3 text-sm leading-[1.7] text-pending-ink">
            <Icon name="gavel" size={20} className="mt-0.5 shrink-0" />
            <span>
              <span className="font-bold">যাচাইকরণ নীতিমালা:</span> যথাযথ প্রমাণ ও কমিটির তথ্য যাচাই
              ছাড়া কোনো মসজিদকে ‘যাচাইকৃত (Verified)’ স্ট্যাটাস দেওয়া যাবে না।
            </span>
          </p>
          {data.pendingMosques.length === 0 ? (
            <p className="text-text-muted">কোনো অপেক্ষমাণ মসজিদ নেই।</p>
          ) : (
            <ul className="space-y-3">
              {data.pendingMosques.map((mosque) => (
                <li key={mosque.id} className="rounded-card border border-border-sage bg-sage p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-emerald-deep">{mosque.name_bn}</p>
                      <p className="text-sm text-text-muted">
                        {mosque.area_label_bn ?? ""} · {districtName(mosque.district_code)}/
                        {mosque.upazila_code}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-text-muted">
                        {toBanglaDigits(mosque.created_at.slice(0, 10))}
                      </span>
                      <Badge kind="pending" />
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-text-muted">
                    সংগঠকের যোগাযোগ (গোপন): {mosque.organizer_contact ?? "পাওয়া যায়নি"}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <form action={approveMosqueAction}>
                      <input type="hidden" name="id" value={mosque.id} />
                      <PendingButton className={buttonClass("primary")}>
                        <Icon name="check" size={18} />
                        যাচাইকৃত (Verified) অনুমোদন করুন
                      </PendingButton>
                    </form>
                    <form action={rejectMosqueAction}>
                      <input type="hidden" name="id" value={mosque.id} />
                      <PendingButton className={buttonClass("secondary")}>
                        অপর্যাপ্ত তথ্য — বাতিল
                      </PendingButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DashboardSection>

        <DashboardSection
          id="mosques"
          icon="mosque"
          title={`সব মসজিদ (${toBanglaDigits(data.allMosques.length)})`}
          subtitle="মসজিদ তালিকা, যাচাইকরণ অবস্থা ও জামাতের সময় — সম্পাদনা নিচের ফর্মে।"
        >
          {data.allMosques.length === 0 ? (
            <p className="text-text-muted">কোনো মসজিদ নেই।</p>
          ) : (
            <DashboardTable head={["মসজিদ", "জেলা / উপজেলা", "যাচাইকরণ", "অবস্থা", "ফজর জামাত"]}>
              {data.allMosques.map((mosque) => (
                <tr key={mosque.id} className="border-b border-border-sage last:border-0">
                  <td className="p-3">
                    <span className="font-semibold text-emerald-deep">{mosque.name_bn}</span>
                    {mosque.area_label_bn ? (
                      <span className="block text-text-muted">{mosque.area_label_bn}</span>
                    ) : null}
                  </td>
                  <td className="p-3">
                    {districtName(mosque.district_code)}/{mosque.upazila_code}
                  </td>
                  <td className="p-3">{verificationBadge(mosque.verification_status)}</td>
                  <td className="p-3">{mosque.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}</td>
                  <td className="p-3">
                    {mosque.fajr_jamaat_time
                      ? toBanglaDigits(mosque.fajr_jamaat_time.slice(0, 5))
                      : "—"}
                  </td>
                </tr>
              ))}
            </DashboardTable>
          )}
          <ul className="mt-4 space-y-3">
            {data.allMosques.map((mosque) => (
              <li key={mosque.id} className="rounded-card border border-border-sage bg-sage p-4">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  <Icon name="settings" size={18} className="text-emerald-deep" />
                  {mosque.name_bn}
                  {verificationBadge(mosque.verification_status)}
                </p>
                <form action={updateMosqueAction} className="mt-3 flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={mosque.id} />
                  <input
                    name="name_bn"
                    defaultValue={mosque.name_bn}
                    required
                    className={`${dashboardInputClass} min-w-48 flex-1`}
                    aria-label="মসজিদের নাম"
                  />
                  <input
                    name="area_label_bn"
                    defaultValue={mosque.area_label_bn ?? ""}
                    placeholder="এলাকা"
                    className={`${dashboardInputClass} min-w-40 flex-1`}
                    aria-label="এলাকা"
                  />
                  <input
                    type="time"
                    name="fajr_jamaat_time"
                    defaultValue={mosque.fajr_jamaat_time?.slice(0, 5) ?? ""}
                    className="min-h-11 rounded-button border border-border-sage bg-white px-3"
                    aria-label="ফজর জামাতের সময়"
                  />
                  <PendingButton className={buttonClass("primary")}>
                    <Icon name="save" size={18} />
                    সংরক্ষণ
                  </PendingButton>
                </form>
                <form action={toggleMosqueActiveAction} className="mt-2">
                  <input type="hidden" name="id" value={mosque.id} />
                  <input type="hidden" name="active" value={mosque.is_active ? "false" : "true"} />
                  <PendingButton className={buttonClass("secondary")}>
                    {mosque.is_active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}
                  </PendingButton>
                </form>
              </li>
            ))}
          </ul>

          <div id="add-mosque" className="mt-6 scroll-mt-24 border-t border-border-sage pt-5">
            <h3 className="flex items-center gap-2 text-lg font-bold text-emerald-deep">
              <Icon name="add_circle" size={22} />
              নিজে মসজিদ যোগ করুন
            </h3>
            <form action={createMosqueAction} className="mt-3 grid gap-2 sm:grid-cols-2">
              <input
                name="name_bn"
                required
                placeholder="মসজিদের নাম (বাংলা)"
                className={dashboardInputClass}
              />
              <input
                name="name_en"
                placeholder="Name in English (slug-এর জন্য)"
                className={dashboardInputClass}
              />
              <select
                name="district_code"
                required
                className={dashboardInputClass}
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
                className={dashboardInputClass}
              />
              <input
                name="area_label_bn"
                placeholder="এলাকা / ঠিকানা"
                className={dashboardInputClass}
              />
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" name="verified" defaultChecked /> যাচাইকৃত ও সক্রিয় হিসেবে যোগ
                করুন
              </label>
              <PendingButton className={buttonClass("primary")}>
                <Icon name="mosque" size={18} />
                মসজিদ যোগ করুন
              </PendingButton>
            </form>
          </div>
        </DashboardSection>

        <DashboardSection
          id="invites"
          icon="group"
          title="Mosque Admin আমন্ত্রণ (স্বেচ্ছাসেবক ও রোল)"
          subtitle="যাচাইকৃত মসজিদের সংগঠককে email দিয়ে আমন্ত্রণ জানান। তিনি ওই email দিয়ে /mosque-admin-এ login করবেন।"
        >
          {verifiedMosques.length === 0 ? (
            <p className="text-text-muted">কোনো যাচাইকৃত মসজিদ নেই।</p>
          ) : (
            <ul className="space-y-3">
              {verifiedMosques.map((mosque) => (
                <li key={mosque.id} className="rounded-card border border-border-sage bg-sage p-4">
                  <p className="font-semibold text-emerald-deep">{mosque.name_bn}</p>
                  <p className="text-sm text-text-muted">
                    {mosque.area_label_bn ?? ""} · {districtName(mosque.district_code)}/
                    {mosque.upazila_code}
                  </p>
                  {mosque.admins.length === 0 ? (
                    <p className="mt-2 text-sm text-text-muted">কোনো সংগঠক আমন্ত্রিত নেই।</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {mosque.admins.map((admin) => (
                        <li
                          key={admin.email}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span className="inline-flex items-center gap-2 text-sm">
                            <Icon name="verified" size={16} className="text-emerald-deep" />
                            {admin.email}
                          </span>
                          <form action={removeMosqueAdminAction}>
                            <input type="hidden" name="mosque_id" value={mosque.id} />
                            <input type="hidden" name="email" value={admin.email} />
                            <PendingButton className={buttonClass("secondary")}>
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
                      className={`${dashboardInputClass} min-w-56 flex-1`}
                    />
                    <PendingButton className={buttonClass("primary")}>
                      <Icon name="send" size={18} />
                      আমন্ত্রণ জানান
                    </PendingButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </DashboardSection>

        <DashboardSection
          id="campaign"
          icon="campaign"
          title="ঘোষণা বোর্ড ও ক্যাম্পেইন ব্যবস্থাপনা (Mosque Announcements)"
          subtitle="সক্রিয় থাকলে হোমপেজে দেখাবে। Migration চালানো না হলে সংরক্ষণ হবে না।"
        >
          <AnnouncementBoard campaign={campaign} />
          <form
            action={saveCampaignAction}
            className="mt-5 grid gap-2 border-t border-border-sage pt-5"
          >
            <input
              name="title"
              required
              defaultValue={campaign?.title ?? ""}
              placeholder="ক্যাম্পেইনের শিরোনাম"
              className={dashboardInputClass}
            />
            <textarea
              name="announcement"
              defaultValue={campaign?.announcement ?? ""}
              placeholder="নতুন ঘোষণা লিখুন (যেমন: আগামীকাল ফজর জামাত ৫:১০ AM)…"
              rows={3}
              className="rounded-button border border-border-sage bg-white px-3 py-2"
            />
            <div className="flex flex-wrap gap-2">
              <input
                type="date"
                name="start_date"
                defaultValue={campaign?.start_date ?? ""}
                className="min-h-11 rounded-button border border-border-sage bg-white px-3"
                aria-label="শুরুর তারিখ"
              />
              <input
                type="date"
                name="end_date"
                defaultValue={campaign?.end_date ?? ""}
                className="min-h-11 rounded-button border border-border-sage bg-white px-3"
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
              <label className="flex min-h-11 flex-wrap items-center gap-2 text-sm">
                প্রকাশের নির্ধারিত সময় (খালি = এখনই)
                <input
                  type="datetime-local"
                  name="scheduled_at"
                  defaultValue={isoToDhakaLocal(campaign?.scheduled_at)}
                  className="min-h-11 rounded-button border border-border-sage bg-white px-3"
                  aria-label="ক্যাম্পেইন প্রকাশের নির্ধারিত সময়"
                />
              </label>
            </div>
            <p className="text-sm text-text-muted">
              নির্ধারিত সময় ভবিষ্যতে হলে সক্রিয় থাকলেও হোমপেজে দেখাবে না — সময় হলেই প্রকাশিত হবে।
            </p>
            <PendingButton className={buttonClass("primary")}>
              <Icon name="send" size={18} />
              প্রকাশ করুন / ক্যাম্পেইন সংরক্ষণ
            </PendingButton>
          </form>
        </DashboardSection>

        <DashboardSection
          id="announcements"
          icon="schedule"
          title="নির্ধারিত ঘোষণা (Scheduled Announcements)"
          subtitle="ভবিষ্যতের সময় দিয়ে ঘোষণা তৈরি করুন — সময় না হওয়া পর্যন্ত হোমপেজ ও আয়োজক ড্যাশবোর্ডে দেখাবে না।"
        >
          {!announcements.available ? (
            <p className="rounded-button border border-pending-border bg-pending-bg p-3 text-sm leading-[1.7] text-pending-ink">
              এই সুবিধার ডাটাবেস migration এখনো চালানো হয়নি — ঘোষণা সংরক্ষণ হবে না। Migration চালালে
              এটি কাজ করবে, ইনশাআল্লাহ।
            </p>
          ) : null}
          {announcements.announcements.length === 0 ? (
            <p className="mt-3 text-text-muted">কোনো ঘোষণা নেই।</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {announcements.announcements.map((announcement) => {
                const due = isAnnouncementDue(announcement, new Date());
                return (
                  <li
                    key={announcement.id}
                    className="rounded-card border border-border-sage bg-sage p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{announcement.title}</span>
                      {due ? (
                        <Badge kind="verified">প্রকাশিত</Badge>
                      ) : announcement.is_active ? (
                        <Badge kind="pending">
                          নির্ধারিত:{" "}
                          {new Date(announcement.scheduled_at).toLocaleString("bn-BD", {
                            timeZone: "Asia/Dhaka",
                          })}
                        </Badge>
                      ) : (
                        <Badge kind="unverified">নিষ্ক্রিয়</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm leading-[1.7] text-text-muted">
                      {announcement.body}
                    </p>
                    <form action={deleteAnnouncementAction} className="mt-2">
                      <input type="hidden" name="id" value={announcement.id} />
                      <PendingButton className={buttonClass("secondary")}>ঘোষণা সরান</PendingButton>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
          <form
            action={createAnnouncementAction}
            className="mt-5 grid gap-2 border-t border-border-sage pt-5"
          >
            <input
              name="title"
              required
              maxLength={160}
              placeholder="ঘোষণার শিরোনাম"
              className={dashboardInputClass}
            />
            <textarea
              name="body"
              required
              maxLength={2000}
              rows={3}
              placeholder="ঘোষণার বিবরণ…"
              className="rounded-button border border-border-sage bg-white px-3 py-2"
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-11 flex-wrap items-center gap-2 text-sm">
                প্রকাশের সময় (খালি = এখনই)
                <input
                  type="datetime-local"
                  name="scheduled_at"
                  className="min-h-11 rounded-button border border-border-sage bg-white px-3"
                  aria-label="ঘোষণা প্রকাশের নির্ধারিত সময়"
                />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" name="is_active" defaultChecked /> সক্রিয়
              </label>
            </div>
            <PendingButton className={buttonClass("primary")}>
              <Icon name="schedule_send" size={18} />
              ঘোষণা সংরক্ষণ / নির্ধারণ করুন
            </PendingButton>
          </form>
        </DashboardSection>

        <DashboardSection
          id="calendar"
          icon="calendar_month"
          title="ক্যাম্পেইন ক্যালেন্ডার ও স্বেচ্ছাসেবী (Campaign Calendar & Volunteers)"
          subtitle="ক্যালেন্ডার ক্যাম্পেইনের তারিখ থেকে তৈরি। স্বেচ্ছাসেবীর যোগাযোগ ব্যক্তিগত — শুধু অ্যাডমিন প্যানেলে, পাবলিকভাবে কখনো নয়।"
        >
          <CampaignCalendarView campaign={campaign} todayIso={dhakaTodayIso()} />
          <h3 className="mt-6 flex items-center gap-2 text-lg font-bold text-emerald-deep">
            <Icon name="volunteer_activism" size={22} />
            স্বেচ্ছাসেবী তালিকা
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
                    <span className="font-semibold">{volunteer.name}</span> · {volunteer.role_label}{" "}
                    ·{" "}
                    {volunteer.mosque_id
                      ? (mosqueNameById.get(volunteer.mosque_id) ?? "মসজিদ")
                      : "কেন্দ্রীয়"}
                    {volunteer.contact_private ? (
                      <span className="text-text-muted">
                        {" "}
                        · যোগাযোগ (ব্যক্তিগত): {volunteer.contact_private}
                      </span>
                    ) : null}
                  </span>
                  <form action={removeVolunteerAction}>
                    <input type="hidden" name="id" value={volunteer.id} />
                    <PendingButton className={buttonClass("secondary")}>সরান</PendingButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <form
            action={createVolunteerAction}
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
              aria-label="মসজিদ (খালি = কেন্দ্রীয়)"
              defaultValue=""
            >
              <option value="">কেন্দ্রীয় স্বেচ্ছাসেবী</option>
              {data.allMosques
                .filter((m) => m.verification_status === "verified" && m.is_active)
                .map((m) => (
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
        </DashboardSection>

        <DashboardSection
          id="sponsors"
          icon="handshake"
          title="স্বচ্ছ স্পন্সর বোর্ড ম্যানেজার (Transparent Sponsor Manager)"
          subtitle="কোনো গোপন প্রচারণা বা কাল্পনিক হিসাব নয় — সক্রিয় পৃষ্ঠপোষক /sponsors পৃষ্ঠায় স্বচ্ছভাবে দেখাবে; পরিমাণ ঐচ্ছিক।"
          action={
            <PendingLink href="/sponsors" className={buttonClass("secondary")}>
              <Icon name="visibility" size={18} />
              পাবলিক স্পন্সর বোর্ড
            </PendingLink>
          }
        >
          <p className="mb-4 flex items-start gap-2 rounded-button border border-border-sage bg-cream p-3 text-sm leading-[1.7]">
            <Icon name="balance" size={20} className="mt-0.5 shrink-0 text-emerald-deep" />
            <span>
              <span className="font-bold">নীতিমালা:</span> অরাজনৈতিক অবস্থান বজায় রাখুন এবং কোনো
              অপ্রকাশিত পেইড প্রমোশন অনুমোদন করবেন না।
            </span>
          </p>
          {sponsors.length === 0 ? (
            <p className="text-text-muted">কোনো পৃষ্ঠপোষক নেই।</p>
          ) : (
            <ul className="space-y-3">
              {sponsors.map((sponsor) => (
                <li key={sponsor.id} className="rounded-card border border-border-sage bg-sage p-4">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <Icon name="handshake" size={20} className="text-emerald-deep" />
                    {sponsor.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- sponsor logo from validated https URL / storage
                      <img
                        src={sponsor.logo_url}
                        alt={`${sponsor.name} লোগো`}
                        width={48}
                        height={48}
                        className="h-12 w-12 rounded-button border border-border-sage bg-white object-contain p-1"
                      />
                    ) : null}
                    <span className="font-semibold">{sponsor.name}</span>
                    {sponsor.is_active ? (
                      <Badge kind="verified">পাবলিক বোর্ডে দৃশ্যমান</Badge>
                    ) : (
                      <Badge kind="unverified">নিষ্ক্রিয়</Badge>
                    )}
                    {sponsor.amount_bdt !== null ? (
                      <span className="text-sm text-text-muted">
                        {toBanglaDigits(sponsor.amount_bdt.toLocaleString("en-IN"))} টাকা
                      </span>
                    ) : null}
                  </div>
                  <form action={updateSponsorAction} className="flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={sponsor.id} />
                    <input
                      name="name"
                      required
                      defaultValue={sponsor.name}
                      className={`${dashboardInputClass} min-w-48 flex-1`}
                      aria-label="পৃষ্ঠপোষকের নাম"
                    />
                    <input
                      name="note"
                      defaultValue={sponsor.note ?? ""}
                      placeholder="স্বচ্ছতা নোট / ডিসক্লোজার"
                      className={`${dashboardInputClass} min-w-48 flex-1`}
                      aria-label="নোট"
                    />
                    <input
                      name="amount_bdt"
                      inputMode="decimal"
                      defaultValue={sponsor.amount_bdt ?? ""}
                      placeholder="পরিমাণ (টাকা, ঐচ্ছিক)"
                      className="min-h-11 rounded-button border border-border-sage bg-white px-3"
                      aria-label="পরিমাণ"
                    />
                    <input
                      name="logo_url"
                      type="url"
                      defaultValue={sponsor.logo_url ?? ""}
                      placeholder="লোগোর https লিংক (ঐচ্ছিক)"
                      className={`${dashboardInputClass} min-w-48 flex-1`}
                      aria-label="লোগোর লিংক"
                    />
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                      <input type="checkbox" name="is_active" defaultChecked={sponsor.is_active} />
                      সক্রিয়
                    </label>
                    <PendingButton className={buttonClass("primary")}>
                      <Icon name="check" size={18} />
                      তথ্য প্রকাশ ও আপডেট করুন
                    </PendingButton>
                  </form>
                  <form action={deleteSponsorAction} className="mt-2">
                    <input type="hidden" name="id" value={sponsor.id} />
                    <PendingButton className={buttonClass("secondary")}>
                      আর্কাইভ / মুছে ফেলুন
                    </PendingButton>
                  </form>
                  <form
                    action={uploadSponsorLogoAction}
                    className="mt-2 flex flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="id" value={sponsor.id} />
                    <label className="flex min-h-11 flex-wrap items-center gap-2 text-sm">
                      লোগো আপলোড (PNG/JPG/WebP, সর্বোচ্চ ২ MB)
                      <input
                        type="file"
                        name="logo_file"
                        accept="image/png,image/jpeg,image/webp"
                        required
                        className="min-h-11 rounded-button border border-border-sage bg-white px-3 py-2"
                        aria-label="লোগো ফাইল"
                      />
                    </label>
                    <PendingButton className={buttonClass("secondary")}>
                      <Icon name="upload" size={18} />
                      লোগো আপলোড করুন
                    </PendingButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <form
            action={createSponsorAction}
            className="mt-5 flex flex-wrap gap-2 border-t border-border-sage pt-5"
          >
            <input
              name="name"
              required
              placeholder="স্পন্সর বা সংস্থার নাম"
              className={`${dashboardInputClass} min-w-48 flex-1`}
            />
            <input
              name="note"
              placeholder="স্বচ্ছতা নোট / ডিসক্লোজার"
              className={`${dashboardInputClass} min-w-48 flex-1`}
            />
            <input
              name="amount_bdt"
              inputMode="decimal"
              placeholder="পরিমাণ (টাকা, ঐচ্ছিক)"
              className="min-h-11 rounded-button border border-border-sage bg-white px-3"
            />
            <input
              name="logo_url"
              type="url"
              placeholder="লোগোর https লিংক (ঐচ্ছিক)"
              className={`${dashboardInputClass} min-w-48 flex-1`}
            />
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="is_active" defaultChecked /> সক্রিয়
            </label>
            <PendingButton className={buttonClass("gold")}>
              <Icon name="add_circle" size={18} />
              নতুন স্পন্সর যুক্ত করুন
            </PendingButton>
          </form>
        </DashboardSection>

        <DashboardSection
          id="qr"
          icon="qr_code_2"
          title="জাগরণ শৃঙ্খল ও মসজিদ QR কোড জেনারেটর"
          subtitle={`${QR_NOT_VERIFIED_BN} আমন্ত্রণে কোনো নাম/নম্বর সংগ্রহ হয় না; শুধু সমষ্টিগত সংখ্যা।`}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              icon="group"
              label="তৈরি আমন্ত্রণ (মোট)"
              value={
                phase3.wakeUpInvitesGenerated === null
                  ? "—"
                  : toBanglaDigits(phase3.wakeUpInvitesGenerated)
              }
            />
            <StatCard
              icon="qr_code_scanner"
              label="QR চেক-ইন আজ"
              value={phase3.qrToday === null ? "—" : toBanglaDigits(phase3.qrToday)}
              note="স্ব-প্রতিবেদিত, যাচাইকৃত নয়"
            />
            <StatCard
              icon="qr_code_2"
              label="QR চেক-ইন মোট"
              value={phase3.qrTotal === null ? "—" : toBanglaDigits(phase3.qrTotal)}
              note="স্ব-প্রতিবেদিত, যাচাইকৃত নয়"
            />
          </div>
          {phase3.qrByMosque.length > 0 ? (
            <div className="mt-4">
              <DashboardTable
                head={["মসজিদ", "QR চেক-ইন আজ (স্ব-প্রতিবেদিত)", "QR চেক-ইন মোট (স্ব-প্রতিবেদিত)"]}
              >
                {phase3.qrByMosque.map((row) => (
                  <tr key={row.mosqueId} className="border-b border-border-sage last:border-0">
                    <td className="p-3 font-semibold text-emerald-deep">
                      {qrNameById.get(row.mosqueId) ?? "মসজিদ"}
                    </td>
                    <td className="p-3">{toBanglaDigits(row.today)}</td>
                    <td className="p-3">{toBanglaDigits(row.total)}</td>
                  </tr>
                ))}
              </DashboardTable>
            </div>
          ) : (
            <p className="mt-4 text-sm text-text-muted">এখনো QR চেক-ইন recorded হয়নি।</p>
          )}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {data.allMosques
              .filter((m) => m.verification_status === "verified" && m.is_active)
              .map((m) => (
                <MosqueQrCard key={m.id} mosqueNameBn={m.name_bn} slug={m.slug} />
              ))}
          </div>
        </DashboardSection>

        <DashboardSection
          id="wall"
          icon="fact_check"
          title="সক্রিয় প্রতিজ্ঞা ও নিরাপত্তা মডারেশন (Pledge Wall)"
          subtitle="গোপনীয়তা: শিশু অঙ্গীকার এই তালিকায় কখনো আসে না — শুধু সমষ্টিগত সংখ্যায় উপরে দেখানো হয়।"
        >
          {data.wallRows.length === 0 ? (
            <p className="text-text-muted">Wall-এ কোনো অঙ্গীকার নেই।</p>
          ) : (
            <DashboardTable head={["প্রতিজ্ঞা আইডি", "বিভাগ / লেবেল", "জেলা", "অবস্থা", "মডারেশন"]}>
              {data.wallRows.map((row) => (
                <tr key={row.id} className="border-b border-border-sage last:border-0">
                  <td className="p-3 font-mono font-semibold">
                    #{toBanglaDigits(row.serial_number)}
                  </td>
                  <td className="p-3">{row.display_label ?? "ফজরের পথিক"}</td>
                  <td className="p-3">{districtName(row.district_code)}</td>
                  <td className="p-3">
                    {row.moderation_status === "visible" ? (
                      <Badge kind="verified">দৃশ্যমান</Badge>
                    ) : (
                      <Badge kind="unverified">লুকানো</Badge>
                    )}
                  </td>
                  <td className="p-3">
                    <form action={togglePledgeModerationAction}>
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="current" value={row.moderation_status} />
                      <PendingButton className={buttonClass("secondary")}>
                        <Icon name="shield_person" size={18} />
                        {row.moderation_status === "visible" ? "লুকাও" : "দেখাও"}
                      </PendingButton>
                    </form>
                  </td>
                </tr>
              ))}
            </DashboardTable>
          )}
        </DashboardSection>

        <DashboardSection
          id="audit"
          icon="history"
          title="Audit log (সমষ্টিগত অডিট লগ)"
          subtitle="প্রতিটি প্রশাসনিক সিদ্ধান্তের হিসাব — আমানতের জবাবদিহি।"
        >
          {data.auditLog.length === 0 ? (
            <p className="text-text-muted">
              কোনো audit entry নেই (migration চালানো না হলে এখানে কিছু দেখাবে না)।
            </p>
          ) : (
            <DashboardTable head={["Action", "Entity", "Actor", "সময়"]}>
              {data.auditLog.map((entry, i) => (
                <tr
                  key={`${entry.created_at}-${i}`}
                  className="border-b border-border-sage last:border-0"
                >
                  <td className="p-3 font-semibold">{entry.action}</td>
                  <td className="p-3">
                    {entry.entity}/{entry.entity_id}
                  </td>
                  <td className="p-3">{entry.actor_email}</td>
                  <td className="p-3">
                    {new Date(entry.created_at).toLocaleString("bn-BD", {
                      timeZone: "Asia/Dhaka",
                    })}
                  </td>
                </tr>
              ))}
            </DashboardTable>
          )}
        </DashboardSection>
      </div>
    </div>
  );
}
