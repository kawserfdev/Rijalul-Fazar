"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ActionButton, PendingButton, PendingLink } from "@/components/ui/PendingButton";
import type { AccountDashboard } from "@/lib/user-account";
import { linkPledgeAction, logoutAction, recordCheckinAction } from "./actions";
import { StatusState } from "@/components/ui/StatusState";
import { Icon } from "@/components/ui/Icon";
import { downloadCanvas } from "@/lib/canvas";
import { formatDateBn, toBanglaDigits } from "@/lib/date";
import {
  clearDeviceDashboardData,
  DEVICE_CHECKIN_KEY,
  DEVICE_PLEDGE_KEY,
  loadDeviceCheckin,
  loadDevicePledge,
  pledgeProgress,
  todayLocalIso,
  type DeviceCheckin,
  type DevicePledge,
} from "@/lib/device-dashboard";
import { drawPledgeCard, PLEDGE_CARD_H, PLEDGE_CARD_W } from "@/lib/pledge-card";
import { Badge, buttonClass } from "@/components/ui/design";
import { CERT_H, CERT_W, certificateEligibility, drawCertificate } from "@/lib/certificate";
import type { ParticipantGroup } from "@/types/database";
import {
  DEFAULT_PRIVACY_SETTINGS,
  loadPrivacySettings,
  savePrivacySettings,
  type PrivacySettings,
} from "@/lib/privacy-settings";

const GROUP_LABELS: Record<ParticipantGroup, string> = {
  child_with_guardian: "শিশু (অভিভাবকের সঙ্গে)",
  teen: "কিশোর",
  youth: "তরুণ",
  adult: "প্রাপ্তবয়স্ক",
  guardian: "অভিভাবক",
};

const cardClass =
  "space-y-gutter-lg rounded-lg border border-border-sage bg-white p-gutter-lg shadow-card sm:p-gutter-xl";
const headingClass = "font-headline text-headline-lg-mobile text-emerald-deep";

/**
 * My 40-day tracker + Guardian Control Center (Stitch
 * 2.1_my_40_day_pledge_tracker, 3.3_personal_40_day_tracker,
 * 2.3_guardian_control_center — HTML-exact section order):
 * greeting header → today check-in → overall progress → 1–40 journal
 * grid → certificate → account → guardian center → reminder/privacy →
 * device data. Child pledges: serial, label and district are never
 * shown anywhere on this page.
 */
type DeviceSnapshot = { pledge: DevicePledge | null; checkin: DeviceCheckin | null };

let cachedRaw: string | null = null;
let cachedSnapshot: DeviceSnapshot | null = null;

function subscribeToDeviceData(): () => void {
  return () => undefined;
}

function readDeviceSnapshot(): DeviceSnapshot {
  let raw = "";
  try {
    raw = `${window.localStorage.getItem(DEVICE_PLEDGE_KEY) ?? ""}|${
      window.localStorage.getItem(DEVICE_CHECKIN_KEY) ?? ""
    }`;
  } catch {
    raw = "";
  }
  if (cachedSnapshot === null || raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSnapshot = { pledge: loadDevicePledge(), checkin: loadDeviceCheckin() };
  }
  return cachedSnapshot;
}

function serverSnapshot(): DeviceSnapshot | null {
  return null;
}

export function MyClient({ account = null }: { account?: AccountDashboard | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const certCanvasRef = useRef<HTMLCanvasElement>(null);
  const snapshot = useSyncExternalStore(subscribeToDeviceData, readDeviceSnapshot, serverSnapshot);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [privacy, setPrivacy] = useState<PrivacySettings>(() =>
    typeof window === "undefined" ? DEFAULT_PRIVACY_SETTINGS : loadPrivacySettings()
  );
  function togglePrivacy(key: keyof PrivacySettings) {
    setPrivacy((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      savePrivacySettings(next);
      return next;
    });
  }
  const [cleared, setCleared] = useState(false);

  const loaded = snapshot !== null;
  const devicePledge = cleared ? null : (snapshot?.pledge ?? null);
  const accountPledge = account?.pledge
    ? {
        version: 1 as const,
        participantGroup: account.pledge.participantGroup,
        startDate: account.pledge.startDate,
        serialLabel: account.pledge.serialLabel,
        isPreviewSerial: false,
        label: account.pledge.label,
        districtCode: account.pledge.districtCode,
      }
    : null;
  const pledge = devicePledge ?? accountPledge;
  const checkin = cleared ? null : (snapshot?.checkin ?? null);

  const redrawCard = useCallback(() => {
    if (canvasRef.current && pledge?.serialLabel) {
      drawPledgeCard(canvasRef.current, {
        label: pledge.label ?? GROUP_LABELS[pledge.participantGroup],
        districtCode: pledge.districtCode ?? "dhaka",
        serialLabel: pledge.serialLabel,
        startDate: pledge.startDate,
      });
    }
  }, [pledge]);

  useEffect(() => {
    redrawCard();
    document.fonts?.ready.then(redrawCard).catch(() => undefined);
  }, [redrawCard]);

  function clearData() {
    clearDeviceDashboardData();
    setConfirmingClear(false);
    setCleared(true);
  }

  const today = todayLocalIso();
  const checkedInToday = checkin?.lastCheckinDate === today;
  const isChild = pledge?.participantGroup === "child_with_guardian";
  const progress = pledge ? pledgeProgress(pledge.startDate, today) : null;
  const showSerial = !isChild && pledge?.serialLabel ? pledge.serialLabel : null;
  const showLabel = !isChild && pledge?.label && privacy.showLabelOnDevice ? pledge.label : null;

  return (
    <div className="flex flex-col gap-section-sm">
      {/* Greeting header (2.1) */}
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Badge kind="gold">
              <Icon name="wb_twilight" size={14} />
              ব্যক্তিগত ডায়েরি
            </Badge>
            {showSerial ? (
              <span className="font-mono text-mono-id text-text-muted">{showSerial}</span>
            ) : null}
          </div>
          <h1 className="font-display text-display-lg-mobile text-emerald-deep lg:text-display-lg">
            আসসালামু আলাইকুম, ফজরের পথিক!
          </h1>
          <p className="max-w-2xl text-body-lg text-text-muted">
            ভোরের এই শান্ত সময়টুকুই তো আপনার সারাদিনের বরকত। প্রতিটি ভোর, পরকালের দিকে এক ধাপ।
          </p>
        </div>
        <p className="flex shrink-0 items-center gap-gutter-xs rounded-full border border-gold bg-cream px-gutter-md py-gutter-xs text-label-lg text-ink">
          <Icon name="schedule" size={16} className="text-emerald-deep" />
          {formatDateBn(today)}
        </p>
      </div>

      {!loaded ? (
        <StatusState
          variant="loading"
          title="তথ্য লোড হচ্ছে"
          description="এই device-এ সংরক্ষিত অঙ্গীকার খোঁজা হচ্ছে।"
        />
      ) : (
        <>
          {cleared ? (
            <StatusState
              variant="success"
              title="তথ্য মুছে ফেলা হয়েছে"
              description="এই device-এ সংরক্ষিত অঙ্গীকার ও চেক-ইন তথ্য মুছে গেছে।"
            />
          ) : null}

          {/* Today check-in (2.1 / 3.3) */}
          <section aria-labelledby="today-heading" className={cardClass}>
            <p className="flex items-center gap-gutter-xs text-label-sm font-semibold tracking-wide text-emerald-hover">
              <Icon name="wb_twilight" size={16} />
              দৈনিক আমল খাতা • স্ব-প্রতিবেদিত
              {progress && !progress.isComplete
                ? ` • আজ: দিন ${toBanglaDigits(progress.dayNumber)}`
                : ""}
            </p>
            <h2 id="today-heading" className={headingClass}>
              {progress && !progress.isComplete
                ? `আজ দিন ${toBanglaDigits(progress.dayNumber)} — আজকে ফজর আদায় করেছেন?`
                : "আজকে ফজর আদায় করেছেন?"}
            </h2>
            <p className="text-body-md text-text-muted">
              {checkedInToday
                ? "আলহামদুলিল্লাহ! আজকের স্ব-প্রতিবেদিত চেক-ইন এই device-এ করা আছে। এটি স্ব-প্রতিবেদিত অংশগ্রহণ — যাচাইকৃত মসজিদ হাজিরা নয়।"
                : "আল্লাহর সন্তুষ্টির নিয়তে দিনের শুরুটা চিহ্নিত করে রাখুন। প্রতিদিনের ধারাবাহিকতাই ৪০ দিনের সাফল্যের চাবিকাঠি।"}
            </p>
            <PendingLink href="/checkin" className={buttonClass("primary", "w-full sm:w-auto")}>
              <Icon name="check_circle" size={18} />
              {checkedInToday ? "চেক-ইন পৃষ্ঠা দেখুন" : "হ্যাঁ, আজকের দিন চিহ্নিত করুন"}
            </PendingLink>
          </section>

          {pledge && progress ? (
            <>
              {/* Overall progress (2.1) */}
              <section aria-labelledby="progress-heading" className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <h2 id="progress-heading" className={headingClass}>
                    সামগ্রিক অগ্রগতি
                  </h2>
                  <Badge kind="verified">
                    <Icon name="event_available" size={14} />
                    চলমান ব্যাচ
                  </Badge>
                </div>
                <p className="font-headline text-headline-lg-mobile text-emerald-deep">
                  {progress.isComplete
                    ? "আলহামদুলিল্লাহ, ৪০ দিন সম্পন্ন হয়েছে!"
                    : `${toBanglaDigits(progress.dayNumber)} / ${toBanglaDigits(progress.totalDays)} দিন সম্পন্ন • ${toBanglaDigits(progress.percent)}%`}
                </p>
                <div
                  role="progressbar"
                  aria-label="৪০ দিনের অগ্রগতি"
                  aria-valuemin={0}
                  aria-valuemax={progress.totalDays}
                  aria-valuenow={progress.dayNumber}
                  className="h-3 w-full overflow-hidden rounded-full bg-sage"
                >
                  <div
                    className="h-full rounded-full bg-emerald-deep"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <p className="text-body-md text-text-muted">
                  অংশগ্রহণকারী: {GROUP_LABELS[pledge.participantGroup]}
                  {showLabel ? ` · লেবেল: ${showLabel}` : ""} · শুরু: {formatDateBn(pledge.startDate)}
                  {" · "}শেষ: {formatDateBn(progress.endDate)}
                  {progress.isComplete
                    ? ""
                    : ` · বাকি ${toBanglaDigits(progress.remainingDays)} দিন`}
                  । ধারাবাহিকতাই বড় কথা, তাড়াহুড়ো নয়।
                </p>
                {isChild ? (
                  <p className="flex gap-gutter-sm rounded-md border border-gold bg-cream px-gutter-lg py-gutter-md text-body-md text-ink">
                    <Icon
                      name="shield_with_heart"
                      size={20}
                      className="shrink-0 text-emerald-deep"
                    />
                    শিশুদের সিরিয়াল, লেবেল বা জেলা সংরক্ষণ বা প্রকাশ করা হয় না। এই দৃশ্যটি শুধু অভিভাবকের
                    device-এর জন্য — শিশু সবসময় অভিভাবকের সঙ্গে মসজিদে যাবে, ইনশাআল্লাহ।
                  </p>
                ) : showSerial ? (
                  <p className="text-body-md text-text-muted">
                    {pledge.isPreviewSerial
                      ? `ডেমো প্রিভিউ সিরিয়াল: ${showSerial} — এটি আসল বৈশ্বিক সিরিয়াল নয়।`
                      : `আপনার সিরিয়াল: ${showSerial}`}
                  </p>
                ) : null}
                <ul
                  className="flex flex-wrap gap-gutter-lg text-label-lg text-ink"
                  aria-label="ট্র্যাকারের চিহ্ন"
                >
                  <li className="flex items-center gap-gutter-xs">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-deep text-white">
                      <Icon name="check" size={14} />
                    </span>
                    সম্পন্ন ({toBanglaDigits(progress.dayNumber)})
                  </li>
                  <li className="flex items-center gap-gutter-xs">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-gold bg-cream text-ink">
                      <Icon name="schedule" size={14} />
                    </span>
                    আজ{progress.isComplete ? "" : ` (দিন ${toBanglaDigits(progress.dayNumber)})`}
                  </li>
                  <li className="flex items-center gap-gutter-xs">
                    <span className="h-6 w-6 rounded-full bg-sage" />
                    আসন্ন ({toBanglaDigits(progress.remainingDays)})
                  </li>
                </ul>
              </section>

              {/* 1–40 journal grid (2.1 / 3.3) */}
              <section aria-labelledby="journal-heading" className={cardClass}>
                <h2 id="journal-heading" className={headingClass}>
                  ১–৪০ দিনের ফজর জার্নাল
                </h2>
                <p className="text-body-md text-text-muted">
                  প্রতিটি ভোর আপনার পরকালের পুঁজি — কোনো প্রতিযোগিতা বা লোকদেখানো নয়।
                </p>
                <div
                  className="grid grid-cols-8 gap-gutter-xs sm:grid-cols-10"
                  aria-label={`৪০ দিনের মধ্যে ${toBanglaDigits(progress.dayNumber)} দিন পার হয়েছে`}
                >
                  {Array.from({ length: progress.totalDays }, (_, i) => {
                    const day = i + 1;
                    const isToday = !progress.isComplete && day === progress.dayNumber;
                    const done = day < progress.dayNumber || progress.isComplete;
                    return (
                      <span
                        key={day}
                        aria-label={`দিন ${toBanglaDigits(day)}${isToday ? " (আজ)" : done ? " (সম্পন্ন)" : " (আসন্ন)"}`}
                        className={
                          isToday
                            ? "flex min-h-9 items-center justify-center rounded-full border-2 border-gold bg-cream text-label-lg text-ink"
                            : done
                              ? "flex min-h-9 items-center justify-center rounded-full bg-emerald-deep text-label-lg text-white"
                              : "flex min-h-9 items-center justify-center rounded-full bg-sage text-label-lg text-text-muted"
                        }
                      >
                        {done ? <Icon name="check" size={16} /> : toBanglaDigits(day)}
                      </span>
                    );
                  })}
                </div>
                <p className="flex items-start gap-gutter-sm text-body-md text-text-muted">
                  <Icon name="favorite" size={20} className="shrink-0 text-emerald-deep" />
                  “একদিন মিস হলে মন খারাপ করবেন না—নতুন নিয়তে কাল আবার শুরু করুন!”
                </p>
              </section>

              {/* Certificate (2.1 / 3.3) — never for child pledges */}
              {certificateEligibility({ isChild, isComplete: progress.isComplete }) !== "none" ? (
                <section
                  aria-labelledby="certificate-heading"
                  className="space-y-gutter-lg rounded-lg border-2 border-gold bg-cream p-gutter-lg shadow-card sm:p-gutter-xl"
                >
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <h2
                      id="certificate-heading"
                      className={`${headingClass} flex items-center gap-gutter-sm`}
                    >
                      <Icon name="workspace_premium" size={24} />
                      সম্মাননা সনদ (Certificate of Consistency)
                    </h2>
                    <Badge kind="gold">
                      {progress.isComplete ? "আনলক হয়েছে" : "দিন ৪০-এ আনলক হবে"}
                    </Badge>
                  </div>
                  <p className="text-body-md text-text-muted">
                    {progress.isComplete
                      ? "আলহামদুলিল্লাহ! আপনি ৪০ দিনের ফজর অঙ্গীকার সম্পন্ন করেছেন! সনদটি ডাউনলোড করে রাখুন, আর দোয়া করুন যেন এই অভ্যাস সারাজীবন থাকে।"
                      : `৪০ দিন পূর্ণ হলে আপনার জন্য ক্লাসিক ক্রিম ও গোল্ড ডিজাইনের প্রিন্ট-যোগ্য সম্মাননা সনদ তৈরি হবে। আর ${toBanglaDigits(progress.remainingDays)} দিন বাকি — এখন শুধু প্রিভিউ দেখা যাবে, সনদে স্পষ্ট লেখা থাকবে এটি প্রিভিউ, সম্পন্ন নয়।`}
                  </p>
                  <canvas
                    ref={certCanvasRef}
                    width={CERT_W}
                    height={CERT_H}
                    className="hidden"
                    aria-hidden="true"
                  />
                  <ActionButton
                    onClick={() => {
                      if (!certCanvasRef.current) return;
                      drawCertificate(certCanvasRef.current, {
                        label: pledge.label ?? GROUP_LABELS[pledge.participantGroup],
                        serialLabel: pledge.serialLabel,
                        startDate: pledge.startDate,
                        endDate: progress.endDate,
                        isPreview: !progress.isComplete,
                      });
                      downloadCanvas(
                        certCanvasRef.current,
                        progress.isComplete
                          ? "rijalul-fajr-certificate.png"
                          : "rijalul-fajr-certificate-preview.png"
                      );
                    }}
                    className={buttonClass(progress.isComplete ? "gold" : "secondary", "w-full")}
                  >
                    <Icon name={progress.isComplete ? "download" : "visibility"} size={18} />
                    {progress.isComplete
                      ? "সনদ ডাউনলোড করুন (PNG)"
                      : "সনদ প্রিভিউ দেখুন (এখনো সম্পন্ন নয়)"}
                  </ActionButton>
                </section>
              ) : null}

              {showSerial ? (
                <section aria-labelledby="pledge-card-heading" className={cardClass}>
                  <h2
                    id="pledge-card-heading"
                    className={`${headingClass} flex items-center gap-gutter-sm`}
                  >
                    <Icon name="badge" size={24} />
                    আমার অঙ্গীকার কার্ড
                  </h2>
                  <canvas
                    ref={canvasRef}
                    width={PLEDGE_CARD_W}
                    height={PLEDGE_CARD_H}
                    className="mx-auto w-full max-w-xs rounded-lg border border-border-sage shadow-card"
                    aria-label="অঙ্গীকার কার্ডের প্রিভিউ"
                  />
                  <ActionButton
                    onClick={() =>
                      canvasRef.current &&
                      downloadCanvas(canvasRef.current, "rijalul-fajr-pledge-card.png")
                    }
                    className={buttonClass("gold", "w-full")}
                  >
                    <Icon name="download" size={18} />
                    কার্ড আবার ডাউনলোড করুন (PNG)
                  </ActionButton>
                </section>
              ) : null}
            </>
          ) : (
            <StatusState
              variant="empty"
              title="এই device-এ কোনো অঙ্গীকার পাওয়া যায়নি"
              description="আপনি এখনো এই device থেকে অঙ্গীকার করেননি, অথবা তথ্য মুছে ফেলেছেন। অঙ্গীকার করলে এখানেই ৪০ দিনের অগ্রগতি দেখা যাবে, ইনশাআল্লাহ।"
              actionLabel="অঙ্গীকার করুন"
              actionHref="/pledge"
            />
          )}

          {/* Account */}
          <section aria-labelledby="account-heading" className={cardClass}>
            <h2 id="account-heading" className={`${headingClass} flex items-center gap-gutter-sm`}>
              <Icon name="person" size={24} />
              আপনার account
            </h2>
            {account ? (
              <>
                <p className="text-body-md text-text-muted">
                  Login করা আছে: {account.email}
                  {account.pledge
                    ? " · অঙ্গীকার account-এর সঙ্গে যুক্ত আছে, অন্য device-এও অগ্রগতি দেখা যাবে।"
                    : " · এখনো কোনো অঙ্গীকার account-এর সঙ্গে যুক্ত হয়নি।"}
                </p>
                {!account.available ? (
                  <p className="text-body-md text-pending-ink">
                    Account-এর তথ্য এখন পাওয়া যাচ্ছে না — device-এর অগ্রগতি আগের মতোই চলছে।
                  </p>
                ) : null}
                {account.available && !account.pledge && devicePledge ? (
                  <form action={linkPledgeAction}>
                    <input
                      type="hidden"
                      name="participantGroup"
                      value={devicePledge.participantGroup}
                    />
                    <input type="hidden" name="startDate" value={devicePledge.startDate} />
                    <input
                      type="hidden"
                      name="serialLabel"
                      value={devicePledge.serialLabel ?? ""}
                    />
                    <input
                      type="hidden"
                      name="districtCode"
                      value={devicePledge.districtCode ?? ""}
                    />
                    <PendingButton className={buttonClass("primary", "w-full")}>
                      <Icon name="link" size={18} />
                      এই device-এর অঙ্গীকার account-এর সঙ্গে যুক্ত করুন
                    </PendingButton>
                  </form>
                ) : null}
                {account.available && checkedInToday && !account.checkinDates.includes(today) ? (
                  <form action={recordCheckinAction}>
                    <input type="hidden" name="prayerDate" value={today} />
                    <PendingButton className={buttonClass("secondary", "w-full")}>
                      <Icon name="check_circle" size={18} />
                      আজকের স্ব-প্রতিবেদিত চেক-ইন account-এ যোগ করুন
                    </PendingButton>
                  </form>
                ) : null}
                {account.checkinDates.length > 0 ? (
                  <div className="space-y-gutter-xs">
                    <p className="font-semibold text-emerald-deep">
                      Account-এ স্ব-প্রতিবেদিত চেক-ইন: {toBanglaDigits(account.checkinDates.length)}{" "}
                      দিন
                    </p>
                    <p className="text-body-md text-text-muted">
                      {account.checkinDates
                        .slice(0, 7)
                        .map((d) => formatDateBn(d))
                        .join(" · ")}
                    </p>
                    <p className="text-body-md text-text-muted">
                      এটি স্ব-প্রতিবেদিত অংশগ্রহণ — যাচাইকৃত মসজিদ হাজিরা নয়, কোনো ranking-ও নয়।
                    </p>
                  </div>
                ) : null}
                <form action={logoutAction}>
                  <PendingButton className={buttonClass("secondary")}>
                    <Icon name="logout" size={18} />
                    Logout করুন
                  </PendingButton>
                </form>
              </>
            ) : (
              <>
                <p className="text-body-md text-text-muted">
                  Login করলে অঙ্গীকার account-এর সঙ্গে যুক্ত করে সব device-এ অগ্রগতি ও চেক-ইন ইতিহাস দেখা
                  যাবে। শিশুর সিরিয়াল কখনো account-এও সংরক্ষণ হয় না।
                </p>
                <PendingLink href="/login" className={buttonClass("primary", "w-full")}>
                  <Icon name="login" size={18} />
                  Login করুন (email / Google)
                </PendingLink>
              </>
            )}
          </section>

          {/* Guardian Control Center (2.3) */}
          <section aria-labelledby="guardian-heading" className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2
                id="guardian-heading"
                className={`${headingClass} flex items-center gap-gutter-sm`}
              >
                <Icon name="shield_with_heart" size={24} />
                অভিভাবক নিয়ন্ত্রণ কেন্দ্র (Guardian Control Center)
              </h2>
              <Badge kind="gold">GUARDIAN-MODE</Badge>
            </div>
            <p className="text-body-md text-text-muted">
              আপনার সন্তানের ফজরের অভ্যাস হোক সম্পূর্ণ নিরাপদ, আনন্দময় ও আপনার তত্ত্বাবধানে।
            </p>
            <p className="flex gap-gutter-sm rounded-md border border-gold bg-cream px-gutter-lg py-gutter-md text-body-md text-ink">
              <Icon name="verified_user" size={20} className="shrink-0 text-emerald-deep" />
              <span>
                <strong>সম্পূর্ণ প্রাইভেট স্পেস (Child Privacy Isolation):</strong> এখানকার কোনো তথ্য বা
                প্রগ্রেস কখনোই পাবলিক কমিউনিটি দেয়ালে প্রকাশ করা হয় না।
              </span>
            </p>

            <div className="rounded-md border border-border-sage bg-sage p-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h3 className="font-headline text-headline-md text-emerald-deep">
                  সন্তানের প্রাইভেট প্রগ্রেস কার্ড
                </h3>
                <Badge kind="verified">শুধুমাত্র অভিভাবকের জন্য দৃশ্যমান</Badge>
              </div>
              {isChild && progress ? (
                <>
                  <p className="mt-gutter-sm text-body-md text-ink">
                    শান্ত ভোরের সাথী — {toBanglaDigits(progress.dayNumber)} /{" "}
                    {toBanglaDigits(progress.totalDays)} দিন সম্পন্ন • পাবলিক শেয়ার: বন্ধ
                  </p>
                  <p className="mt-gutter-xs flex items-center gap-gutter-xs text-body-md text-text-muted">
                    <Icon name="check_circle" size={18} className="text-emerald-deep" />
                    {checkedInToday
                      ? "আজকের চেক-ইন এই device-এ চিহ্নিত আছে — সবসময় অভিভাবকের সঙ্গে মসজিদে যাবে।"
                      : "আজ এখনো চেক-ইন চিহ্নিত হয়নি — অভিভাবকের সঙ্গে গিয়ে চিহ্নিত করুন।"}
                  </p>
                </>
              ) : (
                <p className="mt-gutter-sm text-body-md text-text-muted">
                  এই device-এ শিশুর অঙ্গীকার থাকলে তার প্রগ্রেস শুধু এখানেই, অভিভাবকের চোখে দেখা যাবে —
                  নাম, লেবেল বা সিরিয়াল ছাড়াই।
                </p>
              )}
            </div>

            <div>
              <h3 className="flex items-center gap-gutter-sm font-headline text-headline-md text-emerald-deep">
                <Icon name="edit_calendar" size={22} />
                অভিভাবক রোটেশন শিডিউল
              </h3>
              <p className="mt-gutter-xs text-body-md text-text-muted">
                উদাহরণ রোটেশন — নিজেদের পরিবার ও প্রতিবেশীদের সঙ্গে মিলিয়ে ঠিক করে নিন; তালিকা আপনাদের
                নিজেদের মধ্যেই থাকবে, এখানে কারো যোগাযোগের তথ্য রাখা হয় না।
              </p>
              <ul className="mt-gutter-md grid gap-gutter-sm sm:grid-cols-3">
                {[
                  { days: "শনি – সোম", who: "আব্বু" },
                  { days: "মঙ্গল – বুধ", who: "বড় চাচা" },
                  { days: "বৃহঃ – শুক্র", who: "প্রতিবেশী মামা" },
                ].map((slot) => (
                  <li
                    key={slot.days}
                    className="rounded-md border border-border-sage bg-white px-gutter-lg py-gutter-md"
                  >
                    <span className="block text-label-sm text-text-muted">{slot.days}</span>
                    <span className="font-semibold text-emerald-deep">{slot.who}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="flex items-center gap-gutter-sm font-headline text-headline-md text-emerald-deep">
                <Icon name="fact_check" size={22} />
                শিশু সুরক্ষা কুইক চেকলিস্ট
              </h3>
              <ul className="mt-gutter-md space-y-gutter-sm text-body-md text-ink">
                {[
                  "এশার পর দ্রুত ঘুম নিশ্চিত করা হয়েছে",
                  "আলোকিত ও নিরাপদ রাস্তায় সরাসরি তত্ত্বাবধানে যাতায়াত",
                  "কোনো তদারকিবিহীন মিটআপ নয়",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-gutter-sm">
                    <Icon
                      name="check_circle"
                      size={20}
                      className="mt-0.5 shrink-0 text-emerald-deep"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <PendingLink href="/safety" className={buttonClass("secondary", "w-full")}>
              সম্পূর্ণ অভিভাবক সহায়িকা পড়ুন
              <Icon name="arrow_forward" size={18} />
            </PendingLink>
          </section>

          {/* Kind reminder + wake-up / privacy links (3.3) */}
          <section aria-labelledby="reminder-heading" className={cardClass}>
            <h2 id="reminder-heading" className={`${headingClass} flex items-center gap-gutter-sm`}>
              <Icon name="volunteer_activism" size={24} />
              সদয় স্মরণিকা
            </h2>
            <p className="text-body-md text-text-muted">
              কোনো দিন মিস হয়ে গেলে হতাশ হবেন না। নতুন নিয়তে আবার শুরু করুন—আল্লাহ্ তাআলা ধারাবাহিক
              চেষ্টাকে পছন্দ করেন।
            </p>
            <div className="grid gap-gutter-sm sm:grid-cols-2">
              <PendingLink
                href="/wake-up"
                className="rounded-md border border-border-sage bg-sage p-gutter-lg no-underline hover:bg-cream"
              >
                <Icon name="notifications_active" size={22} className="text-emerald-deep" />
                <span className="mt-gutter-xs flex items-center gap-gutter-xs font-semibold text-emerald-deep">
                  ফজরের রিমাইন্ডার সময় পরিবর্তন করুন
                  <Icon name="arrow_forward" size={16} />
                </span>
                <span className="text-body-md text-text-muted">ওয়েক-আপ চেইন ও অ্যালার্ম সেট করুন</span>
              </PendingLink>
              <PendingLink
                href="#privacy-heading"
                className="rounded-md border border-border-sage bg-sage p-gutter-lg no-underline hover:bg-cream"
              >
                <Icon name="privacy_tip" size={22} className="text-emerald-deep" />
                <span className="mt-gutter-xs flex items-center gap-gutter-xs font-semibold text-emerald-deep">
                  গোপনীয়তা সেটিংস
                  <Icon name="arrow_forward" size={16} />
                </span>
                <span className="text-body-md text-text-muted">
                  ডিসপ্লে লেবেল ও পাবলিক ওয়াল নিয়ন্ত্রণ করুন
                </span>
              </PendingLink>
            </div>
          </section>

          {/* Privacy settings */}
          <section aria-labelledby="privacy-heading" className={cardClass}>
            <h2 id="privacy-heading" className={`${headingClass} flex items-center gap-gutter-sm`}>
              <Icon name="tune" size={24} />
              গোপনীয়তা ও সেটিংস
            </h2>
            <p className="text-body-md text-text-muted">
              এই পছন্দগুলো শুধু এই browser-এই থাকে — server-এ কিছু বদলায় না, কোথাও প্রকাশও হয় না।
            </p>
            {(
              [
                [
                  "showLabelOnDevice",
                  "এই device-এ আমার লেবেল দেখান",
                  "বন্ধ করলেও অঙ্গীকার ঠিকই থাকবে, শুধু লেবেলটা চোখের আড়ালে।",
                ],
                [
                  "fajrReminderNote",
                  "ফজরের স্মরণিকা নোট",
                  "এই পৃষ্ঠায় মৃদু স্মরণ — কোনো push notification পাঠানো হয় না।",
                ],
                ["sharePrompts", "শেয়ার কার্ডের আমন্ত্রণ", "আপনজনকে ডাকতে চাইলে তবেই — জোরাজুরি নেই।"],
              ] as const
            ).map(([key, title, detail]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-gutter-lg rounded-md border border-border-sage bg-sage px-gutter-lg py-gutter-md"
              >
                <div>
                  <p className="font-semibold text-emerald-deep">{title}</p>
                  <p className="text-body-md text-text-muted">{detail}</p>
                </div>
                <ActionButton
                  role="switch"
                  aria-checked={privacy[key]}
                  aria-label={title}
                  onClick={() => togglePrivacy(key)}
                  className={
                    privacy[key]
                      ? "min-h-11 shrink-0 rounded-full bg-emerald-deep px-gutter-lg py-gutter-sm text-label-lg text-white"
                      : "min-h-11 shrink-0 rounded-full border border-border-sage bg-white px-gutter-lg py-gutter-sm text-label-lg text-text-muted"
                  }
                >
                  {privacy[key] ? "চালু" : "বন্ধ"}
                </ActionButton>
              </div>
            ))}
            {privacy.fajrReminderNote ? (
              <p className="flex items-start gap-gutter-sm text-body-md text-text-muted">
                <Icon
                  name="notifications_active"
                  size={20}
                  className="shrink-0 text-emerald-deep"
                />
                মনে রাখুন: আজ রাতে তাড়াতাড়ি ঘুম, কাল ভোরে মসজিদ — নিজের ও আপনজনের পরকালের জন্য।
              </p>
            ) : null}
          </section>

          {pledge || checkin ? (
            <section aria-labelledby="device-data-heading" className={cardClass}>
              <h2
                id="device-data-heading"
                className={`${headingClass} flex items-center gap-gutter-sm`}
              >
                <Icon name="smartphone" size={24} />
                এই device-এর তথ্য
              </h2>
              <p className="text-body-md text-text-muted">
                অঙ্গীকার ও চেক-ইনের তথ্য শুধু এই browser-এই থাকে। চাইলে যেকোনো সময় মুছে ফেলতে পারেন —
                মুছলে এই পৃষ্ঠায় আর অগ্রগতি দেখা যাবে না।
              </p>
              {confirmingClear ? (
                <div className="space-y-gutter-md">
                  <p className="font-semibold text-warning-ink">
                    নিশ্চিত তো? এই device-এর অঙ্গীকার ও চেক-ইন তথ্য মুছে যাবে।
                  </p>
                  <div className="flex flex-wrap gap-gutter-sm">
                    <ActionButton onClick={clearData} className={buttonClass("primary")}>
                      <Icon name="delete" size={18} />
                      হ্যাঁ, মুছে ফেলুন
                    </ActionButton>
                    <ActionButton
                      onClick={() => setConfirmingClear(false)}
                      className={buttonClass("secondary")}
                    >
                      বাতিল
                    </ActionButton>
                  </div>
                </div>
              ) : (
                <ActionButton
                  onClick={() => setConfirmingClear(true)}
                  className="inline-flex min-h-11 items-center justify-center gap-gutter-xs rounded-md border border-warning-border bg-white px-gutter-lg py-gutter-sm text-label-lg text-warning-ink hover:bg-warning-bg"
                >
                  <Icon name="delete" size={18} />
                  এই device-এর তথ্য মুছুন
                </ActionButton>
              )}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
