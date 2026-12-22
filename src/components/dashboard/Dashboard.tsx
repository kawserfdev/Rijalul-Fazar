import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass } from "@/components/ui/design";
import { toBanglaDigits } from "@/lib/date";
import type { SevenDayPoint } from "@/lib/dashboard-chart";
import type { Campaign } from "@/lib/admin/phase2";
import {
  buildCampaignCalendar,
  isCampaignDue,
  noticeMessageBn,
  type SchedulableAnnouncement,
} from "@/lib/dashboard-functionality";

/**
 * HTML-exact dashboard pieces, ported from the Stitch design HTML
 * (9._organizer_dashboard + 9.1-9.7 + 3.1-3.4): sub-nav pill row,
 * sidebar, 4 stat cards with Material icons, 7-day bar chart,
 * announcement board and report-export card. Presentational only —
 * every number comes from real aggregates passed in by the page;
 * nothing here invents the design mock's statistics. All links are
 * PendingLink (button loading rule).
 */

export interface DashboardNavItem {
  href: string;
  icon: string;
  label: string;
}

/** White pill-row sub-navigation, exactly like 9._organizer_dashboard. */
export function DashboardSubNav({
  items,
  activeHref,
  ariaLabel,
}: {
  items: DashboardNavItem[];
  activeHref?: string;
  ariaLabel: string;
}) {
  return (
    <nav
      aria-label={ariaLabel}
      className="flex gap-1 overflow-x-auto rounded-full border border-border-sage bg-white p-1.5 shadow-card"
    >
      {items.map((item) => {
        const active = item.href === (activeHref ?? items[0]?.href);
        return (
          <PendingLink
            key={`${item.href}-${item.label}`}
            href={item.href}
            className={`min-h-11 shrink-0 rounded-full px-4 py-2 text-sm font-semibold no-underline transition-colors ${
              active
                ? "bg-emerald-deep text-white"
                : "text-ink hover:bg-sage hover:text-emerald-deep"
            }`}
          >
            <Icon name={item.icon} size={18} />
            {item.label}
          </PendingLink>
        );
      })}
    </nav>
  );
}

/** Left sidebar card, like 9.1-9.7 (mosque office) and 3.1-3.4 (admin). */
export function DashboardSidebar({
  eyebrow,
  title,
  role,
  items,
  activeHref,
  ariaLabel,
}: {
  eyebrow: string;
  title: string;
  role: string;
  items: DashboardNavItem[];
  activeHref?: string;
  ariaLabel: string;
}) {
  return (
    <aside className="rounded-[24px] border border-border-sage bg-white p-4 shadow-card lg:sticky lg:top-4">
      <p className="text-xs text-text-muted">{eyebrow}</p>
      <p className="mt-0.5 text-lg font-bold leading-snug text-emerald-deep">{title}</p>
      <p className="mt-0.5 font-mono text-xs tracking-wide text-text-muted">{role}</p>
      <nav aria-label={ariaLabel} className="mt-3 space-y-1 border-t border-border-sage pt-3">
        {items.map((item) => {
          const active = item.href === (activeHref ?? items[0]?.href);
          return (
            <PendingLink
              key={`${item.href}-${item.label}`}
              href={item.href}
              className={`min-h-11 w-full rounded-button px-3 py-2 text-sm font-semibold no-underline transition-colors ${
                active
                  ? "bg-emerald-deep text-white"
                  : "text-ink hover:bg-sage hover:text-emerald-deep"
              }`}
            >
              <span className="flex w-full items-center gap-2 text-left">
                <Icon name={item.icon} size={20} />
                {item.label}
              </span>
            </PendingLink>
          );
        })}
      </nav>
    </aside>
  );
}

/** Stat card with Material icon, like the design's 4-card row. */
export function StatCard({
  icon,
  label,
  value,
  note,
}: {
  icon: string;
  label: string;
  /** Pre-formatted Bangla value (suppression already applied). */
  value: string;
  note?: string;
}) {
  return (
    <div className="rounded-card border border-border-sage bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-text-muted">{label}</p>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sage text-emerald-deep">
          <Icon name={icon} size={20} />
        </span>
      </div>
      <p className="mt-1 text-3xl font-bold leading-tight text-emerald-deep">{value}</p>
      {note ? <p className="mt-1 text-sm text-text-muted">{note}</p> : null}
    </div>
  );
}

/** Big white dashboard section card (radius 24) with icon heading. */
export function DashboardSection({
  id,
  icon,
  title,
  subtitle,
  action,
  tone = "white",
  className = "",
  children,
}: {
  id?: string;
  icon: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  tone?: "white" | "cream";
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={title}
      className={`scroll-mt-24 rounded-[24px] border border-border-sage ${
        tone === "cream" ? "bg-cream" : "bg-white"
      } p-5 shadow-card sm:p-6 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold leading-snug text-emerald-deep">
            <Icon name={icon} size={24} />
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 text-sm leading-[1.7] text-text-muted">{subtitle}</p>
          ) : null}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function barHeight(value: number | null, max: number): string {
  if (value === null) return "14%"; // suppressed stub, not proportional
  if (value === 0 || max === 0) return "2%";
  return `${Math.max(6, Math.round((value / max) * 100))}%`;
}

function barLabel(value: number | null): string {
  return value === null ? "<৫" : toBanglaDigits(value);
}

/**
 * 7-day attendance bar chart from real aggregates. Two honest series:
 * mosque-verified (emerald) and self-reported (gold), never merged.
 * Suppressed small counts (1-4) show a dashed stub labelled <৫.
 */
export function SevenDayChart({ points }: { points: SevenDayPoint[] }) {
  const max = Math.max(0, ...points.flatMap((p) => [p.selfReported ?? 0, p.verifiedMosque ?? 0]));
  const anyData = points.some(
    (p) =>
      p.selfReported === null ||
      p.verifiedMosque === null ||
      (p.selfReported ?? 0) > 0 ||
      (p.verifiedMosque ?? 0) > 0
  );
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4 text-sm text-text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-full bg-emerald-deep" />
          মসজিদ-যাচাইকৃত উপস্থিতি
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-full bg-gold" />
          স্ব-প্রতিবেদিত চেক-ইন
        </span>
      </div>
      <div
        role="img"
        aria-label="গত ৭ দিনের ফজর চেক-ইন বার চার্ট; যাচাইকৃত ও স্ব-প্রতিবেদিত আলাদা করে দেখানো হয়েছে, ৫-এর কম সংখ্যা গোপন রাখা হয়েছে"
        className="mt-4 flex h-48 items-end gap-2 border-b border-border-sage px-1 sm:gap-4"
      >
        {points.map((point) => (
          <div
            key={point.date}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
          >
            <div className="flex h-full w-full items-end justify-center gap-1">
              <div className="flex h-full w-4 flex-col items-center justify-end gap-1 sm:w-6">
                <span className="text-[11px] font-semibold text-emerald-deep">
                  {barLabel(point.verifiedMosque)}
                </span>
                <div
                  title={`${point.date} যাচাইকৃত: ${point.verifiedMosque === null ? "<৫ (গোপন)" : toBanglaDigits(point.verifiedMosque)}`}
                  className={`w-full rounded-t-md bg-emerald-deep ${
                    point.verifiedMosque === null
                      ? "border border-dashed border-emerald-deep bg-verified-bg"
                      : ""
                  }`}
                  style={{ height: barHeight(point.verifiedMosque, max) }}
                />
              </div>
              <div className="flex h-full w-4 flex-col items-center justify-end gap-1 sm:w-6">
                <span className="text-[11px] font-semibold text-pending-ink">
                  {barLabel(point.selfReported)}
                </span>
                <div
                  title={`${point.date} স্ব-প্রতিবেদিত: ${point.selfReported === null ? "<৫ (গোপন)" : toBanglaDigits(point.selfReported)}`}
                  className={`w-full rounded-t-md bg-gold ${
                    point.selfReported === null
                      ? "border border-dashed border-gold bg-pending-bg"
                      : ""
                  }`}
                  style={{ height: barHeight(point.selfReported, max) }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 px-1 sm:gap-4" aria-hidden="true">
        {points.map((point) => (
          <p key={point.date} className="flex-1 text-center text-sm text-text-muted">
            {point.weekdayBn}
          </p>
        ))}
      </div>
      <p className="mt-3 text-sm leading-[1.7] text-text-muted">
        {anyData
          ? "স্ব-প্রতিবেদিত চেক-ইন যাচাইকৃত হাজিরা নয় — দুটি হিসাব আলাদা রাখা হয়েছে। ৫-এর কম সংখ্যা গোপনীয়তার জন্য <৫ হিসেবে দেখানো হয়।"
          : "গত ৭ দিনে এখনো কোনো চেক-ইন recorded হয়নি। স্ব-প্রতিবেদিত ও যাচাইকৃত হিসাব এখানে আলাদা করে দেখানো হবে, ইনশাআল্লাহ।"}
      </p>
      <table className="sr-only">
        <caption>গত ৭ দিনের চেক-ইন (সমষ্টিগত)</caption>
        <thead>
          <tr>
            <th>তারিখ</th>
            <th>মসজিদ-যাচাইকৃত</th>
            <th>স্ব-প্রতিবেদিত</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.date}>
              <td>{point.date}</td>
              <td>{point.verifiedMosque === null ? "<৫ (গোপন)" : point.verifiedMosque}</td>
              <td>{point.selfReported === null ? "<৫ (গোপন)" : point.selfReported}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Announcement board (campaign), like 9._organizer / 9.5. Read-only view. */
export function AnnouncementBoard({ campaign }: { campaign: Campaign | null }) {
  if (!campaign) {
    return (
      <div className="rounded-button border border-border-sage bg-sage p-4">
        <p className="flex items-center gap-2 font-semibold text-emerald-deep">
          <Icon name="campaign" size={20} />
          এখনো কোনো ঘোষণা নেই
        </p>
        <p className="mt-1 text-sm leading-[1.7] text-text-muted">
          ক্যাম্পেইন ঘোষণা প্রকাশ হলে তা এখানে ও হোমপেজে দেখাবে, ইনশাআল্লাহ।
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {campaign.is_active && isCampaignDue(campaign.scheduled_at, new Date()) ? (
          <Badge kind="verified">
            <Icon name="campaign" size={14} /> প্রকাশিত (Active)
          </Badge>
        ) : campaign.is_active && campaign.scheduled_at ? (
          <Badge kind="pending">
            <Icon name="schedule" size={14} /> নির্ধারিত সময়ে প্রকাশিত হবে:{" "}
            {new Date(campaign.scheduled_at).toLocaleString("bn-BD", {
              timeZone: "Asia/Dhaka",
            })}
          </Badge>
        ) : (
          <Badge kind="unverified">অপ্রকাশিত</Badge>
        )}
        {campaign.start_date || campaign.end_date ? (
          <span className="inline-flex items-center gap-1 text-sm text-text-muted">
            <Icon name="calendar_month" size={16} />
            {campaign.start_date ? toBanglaDigits(campaign.start_date) : "—"} থেকে{" "}
            {campaign.end_date ? toBanglaDigits(campaign.end_date) : "—"}
          </span>
        ) : null}
      </div>
      <p className="text-lg font-bold leading-snug text-emerald-deep">{campaign.title}</p>
      {campaign.announcement ? (
        <div className="rounded-button border border-border-sage bg-sage p-4 text-sm leading-[1.7]">
          {campaign.announcement}
        </div>
      ) : null}
    </div>
  );
}

/** Report export card, like 9._organizer / 9.6. Real links only. */
export function ReportExportCard({
  csvHref,
  extraHref,
  extraLabel,
  extraIcon = "print",
}: {
  csvHref?: string;
  extraHref?: string;
  extraLabel?: string;
  extraIcon?: string;
}) {
  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 text-sm leading-[1.7] text-text-muted">
        <Icon name="privacy_tip" size={20} className="mt-0.5 shrink-0 text-emerald-deep" />
        এক্সপোর্টে ব্যক্তিগত নাম, যোগাযোগ বা শিশুর তথ্য থাকে না — শুধু সমষ্টিগত হিসাব, স্ব-প্রতিবেদিত লেবেলসহ।
      </p>
      {csvHref ? (
        <PendingLink
          href={csvHref}
          className="min-h-11 w-full rounded-button border border-border-sage bg-sage px-4 py-3 font-semibold text-ink no-underline transition-colors hover:bg-verified-bg"
        >
          <span className="flex w-full items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Icon name="table_view" size={20} className="text-emerald-deep" />
              উপস্থিতি ও সমষ্টিগত হিসাব (Excel/CSV)
            </span>
            <Icon name="download" size={20} className="text-emerald-deep" />
          </span>
        </PendingLink>
      ) : null}
      {extraHref && extraLabel ? (
        <PendingLink
          href={extraHref}
          className="min-h-11 w-full rounded-button border border-border-sage bg-sage px-4 py-3 font-semibold text-ink no-underline transition-colors hover:bg-verified-bg"
        >
          <span className="flex w-full items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Icon name={extraIcon} size={20} className="text-emerald-deep" />
              {extraLabel}
            </span>
            <Icon name="arrow_forward" size={20} className="text-emerald-deep" />
          </span>
        </PendingLink>
      ) : null}
    </div>
  );
}

/** Shared table shell matching the design's audit/pledge tables. */
export function DashboardTable({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-card border border-border-sage">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead>
          <tr className="border-b border-border-sage bg-sage">
            {head.map((label) => (
              <th key={label} className="p-3 font-semibold text-text-muted">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export const dashboardInputClass =
  "min-h-11 w-full rounded-button border border-border-sage bg-white px-3 text-ink placeholder:text-text-muted";
export const dashboardPrimaryButton = buttonClass("primary");
export const dashboardGoldButton = buttonClass("gold");
export const dashboardSecondaryButton = buttonClass("secondary");

/** Honest Bangla notice after a server action (?notice=<code>). */
export function NoticeBanner({ code }: { code?: string | null }) {
  const message = noticeMessageBn(code);
  if (!message) return null;
  const isProblem = /migration|হয়নি|মেলেনি|ঠিকমতো/.test(message);
  return (
    <p
      role="status"
      className={`flex items-start gap-2 rounded-card border p-4 text-sm leading-[1.7] ${
        isProblem
          ? "border-pending-border bg-pending-bg text-pending-ink"
          : "border-verified-border bg-verified-bg text-emerald-deep"
      }`}
    >
      <Icon name={isProblem ? "info" : "check_circle"} size={20} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

/**
 * Campaign calendar from the campaigns table dates (40-day campaign).
 * Missing dates show an honest empty state — no invented schedule.
 */
export function CampaignCalendarView({
  campaign,
  todayIso,
}: {
  campaign: Campaign | null;
  todayIso: string;
}) {
  const days = buildCampaignCalendar(campaign?.start_date, campaign?.end_date, todayIso);
  if (days.length === 0) {
    return (
      <p className="text-sm leading-[1.7] text-text-muted">
        ক্যাম্পেইনের শুরু ও শেষের তারিখ এখনো নির্ধারিত নয়। Super Admin ঘোষণা বোর্ডে তারিখ সংরক্ষণ করলে
        এখানে দিনভিত্তিক ক্যালেন্ডার দেখাবে, ইনশাআল্লাহ।
      </p>
    );
  }
  const today = days.find((day) => day.state === "today");
  return (
    <div>
      <p className="text-sm leading-[1.7] text-text-muted">
        {campaign?.title} · {toBanglaDigits(campaign?.start_date ?? "")} থেকে{" "}
        {toBanglaDigits(campaign?.end_date ?? "")} · মোট {toBanglaDigits(days.length)} দিন
        {today ? ` · আজ ${toBanglaDigits(today.dayNumber)}তম দিন` : ""}
      </p>
      <ol className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7" aria-label="ক্যাম্পেইন ক্যালেন্ডার">
        {days.map((day) => (
          <li
            key={day.date}
            aria-current={day.state === "today" ? "date" : undefined}
            className={`rounded-button border p-2 text-center ${
              day.state === "today"
                ? "border-gold bg-cream shadow-card"
                : day.state === "past"
                  ? "border-border-sage bg-sage text-text-muted"
                  : "border-border-sage bg-white"
            }`}
          >
            <span className="block text-xs text-text-muted">
              দিন {toBanglaDigits(day.dayNumber)}
            </span>
            <span
              className={`block text-base font-bold ${
                day.state === "today" ? "text-emerald-deep" : ""
              }`}
            >
              {toBanglaDigits(day.date.slice(8, 10))}
            </span>
            <span className="block text-[11px] text-text-muted">{day.weekdayBn}</span>
            <span className="block text-[11px] text-text-muted">
              {toBanglaDigits(day.date.slice(0, 7))}
            </span>
            {day.state === "today" ? (
              <span className="mt-1 inline-block rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-ink">
                আজ
              </span>
            ) : day.state === "past" ? (
              <span className="mt-1 block text-[11px]">অতিবাহিত</span>
            ) : (
              <span className="mt-1 block text-[11px]">আসছে</span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Due (published) announcements list — future ones never reach here. */
export function DueAnnouncementsList({
  announcements,
}: {
  announcements: SchedulableAnnouncement[];
}) {
  if (announcements.length === 0) return null;
  return (
    <ul className="space-y-3">
      {announcements.map((announcement) => (
        <li key={announcement.id} className="rounded-button border border-border-sage bg-sage p-4">
          <p className="flex flex-wrap items-center gap-2 font-bold text-emerald-deep">
            <Icon name="campaign" size={18} />
            {announcement.title}
            <span className="text-xs font-normal text-text-muted">
              {new Date(announcement.scheduled_at).toLocaleString("bn-BD", {
                timeZone: "Asia/Dhaka",
              })}
            </span>
          </p>
          <p className="mt-1 text-sm leading-[1.7]">{announcement.body}</p>
        </li>
      ))}
    </ul>
  );
}
