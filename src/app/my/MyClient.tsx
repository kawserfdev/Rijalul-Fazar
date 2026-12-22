"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ActionButton, PendingButton, PendingLink } from "@/components/ui/PendingButton";
import type { AccountDashboard } from "@/lib/user-account";
import { linkPledgeAction, logoutAction, recordCheckinAction } from "./actions";
import { StatusState } from "@/components/ui/StatusState";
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
  "space-y-4 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6";

/**
 * User dashboard phase 1: device-local only, no login. Reads the pledge
 * and check-in records saved on this device at pledge/check-in time.
 * Child pledges show a guardian view — no serial is stored or shown.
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
  // Null during SSR/first paint (loading state), then device-local data.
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

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Badge kind="gold">প্রতিটি ভোর, পরকালের দিকে এক ধাপ</Badge>
        <h1 className="text-3xl font-bold leading-snug text-emerald-deep sm:text-4xl">
          আমার অগ্রগতি
        </h1>
        <p className="max-w-2xl leading-[1.8] text-text-muted">
          আজও জেগেছেন? আলহামদুলিল্লাহ। এই device-এ সংরক্ষিত তথ্য থেকে আপনার ৪০ দিনের অঙ্গীকারের অগ্রগতি —
          Login করে account-এর সঙ্গে যুক্ত করলে অন্য device-এও একই অগ্রগতি দেখা যাবে।
        </p>
      </div>

      <section aria-labelledby="account-heading" className={cardClass}>
        <h2 id="account-heading" className="text-lg font-bold text-slate-950">
          আপনার account
        </h2>
        {account ? (
          <>
            <p className="text-sm leading-[1.7] text-slate-700">
              Login করা আছে: {account.email}
              {account.pledge
                ? " · অঙ্গীকার account-এর সঙ্গে যুক্ত আছে, অন্য device-এও অগ্রগতি দেখা যাবে।"
                : " · এখনো কোনো অঙ্গীকার account-এর সঙ্গে যুক্ত হয়নি।"}
            </p>
            {!account.available ? (
              <p className="text-sm leading-[1.7] text-amber-900">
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
                <input type="hidden" name="serialLabel" value={devicePledge.serialLabel ?? ""} />
                <input type="hidden" name="districtCode" value={devicePledge.districtCode ?? ""} />
                <PendingButton className="min-h-11 w-full rounded-xl bg-emerald-800 px-5 py-2.5 font-semibold text-white hover:bg-emerald-900">
                  এই device-এর অঙ্গীকার account-এর সঙ্গে যুক্ত করুন
                </PendingButton>
              </form>
            ) : null}
            {account.available && checkedInToday && !account.checkinDates.includes(today) ? (
              <form action={recordCheckinAction}>
                <input type="hidden" name="prayerDate" value={today} />
                <PendingButton className="min-h-11 w-full rounded-xl border border-emerald-700 px-5 py-2.5 font-semibold text-emerald-900 hover:bg-emerald-50">
                  আজকের স্ব-প্রতিবেদিত চেক-ইন account-এ যোগ করুন
                </PendingButton>
              </form>
            ) : null}
            {account.checkinDates.length > 0 ? (
              <div className="space-y-1">
                <p className="font-semibold text-slate-950">
                  Account-এ স্ব-প্রতিবেদিত চেক-ইন: {toBanglaDigits(account.checkinDates.length)} দিন
                </p>
                <p className="text-sm leading-[1.7] text-slate-700">
                  {account.checkinDates
                    .slice(0, 7)
                    .map((d) => formatDateBn(d))
                    .join(" · ")}
                </p>
                <p className="text-sm text-slate-600">
                  এটি স্ব-প্রতিবেদিত অংশগ্রহণ — যাচাইকৃত মসজিদ হাজিরা নয়, কোনো ranking-ও নয়।
                </p>
              </div>
            ) : null}
            <form action={logoutAction}>
              <PendingButton className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 py-2.5 font-semibold text-slate-800 hover:bg-slate-50">
                Logout করুন
              </PendingButton>
            </form>
          </>
        ) : (
          <>
            <p className="text-sm leading-[1.7] text-slate-700">
              Login করলে অঙ্গীকার account-এর সঙ্গে যুক্ত করে সব device-এ অগ্রগতি ও চেক-ইন ইতিহাস দেখা
              যাবে। শিশুর সিরিয়াল কখনো account-এও সংরক্ষণ হয় না।
            </p>
            <PendingLink
              href="/login"
              className="min-h-11 w-full rounded-xl bg-emerald-800 px-5 py-2.5 font-semibold text-white no-underline hover:bg-emerald-900"
            >
              Login করুন (email / Google)
            </PendingLink>
          </>
        )}
      </section>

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

          {pledge && progress ? (
            <section aria-labelledby="pledge-progress-heading" className={cardClass}>
              <h2 id="pledge-progress-heading" className="text-lg font-bold text-slate-950">
                ৪০ দিনের ফজর অঙ্গীকার
              </h2>
              <p className="text-sm leading-[1.7] text-slate-700">
                অংশগ্রহণকারী: {GROUP_LABELS[pledge.participantGroup]}
                {pledge.label && privacy.showLabelOnDevice ? ` · লেবেল: ${pledge.label}` : ""}
              </p>

              {isChild ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-[1.7] text-amber-950">
                  শিশুদের সিরিয়াল সংরক্ষণ বা প্রকাশ করা হয় না। এই দৃশ্যটি শুধু অভিভাবকের device-এর জন্য —
                  শিশু সবসময় অভিভাবকের সঙ্গে মসজিদে যাবে, ইনশাআল্লাহ।
                </p>
              ) : pledge.serialLabel ? (
                <p className="text-sm leading-[1.7] text-slate-700">
                  {pledge.isPreviewSerial
                    ? `ডেমো প্রিভিউ সিরিয়াল: ${pledge.serialLabel} — এটি আসল বৈশ্বিক সিরিয়াল নয়।`
                    : `আপনার সিরিয়াল: ${pledge.serialLabel}`}
                </p>
              ) : null}

              <div className="space-y-2">
                <p className="font-semibold text-slate-950">
                  {progress.isComplete
                    ? "আলহামদুলিল্লাহ, ৪০ দিন সম্পন্ন হয়েছে!"
                    : `আজ ${toBanglaDigits(progress.dayNumber)}তম দিন — মোট ${toBanglaDigits(progress.totalDays)} দিনের মধ্যে`}
                </p>
                <div
                  role="progressbar"
                  aria-label="৪০ দিনের অগ্রগতি"
                  aria-valuemin={0}
                  aria-valuemax={progress.totalDays}
                  aria-valuenow={progress.dayNumber}
                  className="h-3 w-full overflow-hidden rounded-full bg-emerald-50"
                >
                  <div
                    className="h-full rounded-full bg-emerald-700"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <p className="text-sm leading-[1.7] text-slate-700">
                  শুরু: {formatDateBn(pledge.startDate)} · শেষ: {formatDateBn(progress.endDate)}
                  {progress.isComplete
                    ? ""
                    : ` · বাকি ${toBanglaDigits(progress.remainingDays)} দিন`}
                </p>
              </div>

              <div className="space-y-2">
                <p className="font-semibold text-emerald-deep">৪০ দিনের অভ্যাস ট্র্যাকার</p>
                <div
                  className="grid grid-cols-8 gap-1.5 sm:grid-cols-10"
                  aria-label={`৪০ দিনের মধ্যে ${toBanglaDigits(progress.dayNumber)} দিন পার হয়েছে`}
                >
                  {Array.from({ length: progress.totalDays }, (_, i) => (
                    <span
                      key={i}
                      className={
                        i < progress.dayNumber
                          ? "flex min-h-8 items-center justify-center rounded-full bg-emerald-deep text-xs font-semibold text-white"
                          : "flex min-h-8 items-center justify-center rounded-full bg-sage text-xs font-semibold text-text-muted"
                      }
                    >
                      {toBanglaDigits(i + 1)}
                    </span>
                  ))}
                </div>
                <p className="text-sm leading-[1.8] text-text-muted">
                  {progress.isComplete
                    ? "৪০ দিন পূর্ণ! এবার আপনজনদেরও এই আলোর পথে ডাকুন।"
                    : "একদিন মিস হলে মন খারাপ নয় — পরের ভোরটাই নতুন সুযোগ, ইনশাআল্লাহ।"}
                </p>
              </div>

              {certificateEligibility({ isChild, isComplete: progress.isComplete }) !== "none" ? (
                <div className="space-y-3 rounded-card border-2 border-gold bg-cream p-4">
                  <p className="font-bold text-emerald-deep">
                    {progress.isComplete
                      ? "আলহামদুলিল্লাহ! আপনি ৪০ দিনের ফজর অঙ্গীকার সম্পন্ন করেছেন!"
                      : "সম্মাননা সনদ আপনার জন্য অপেক্ষা করছে"}
                  </p>
                  <p className="text-sm leading-[1.8] text-text-muted">
                    {progress.isComplete
                      ? "সনদটি ডাউনলোড করে রাখুন, আর দোয়া করুন যেন এই অভ্যাস সারাজীবন থাকে।"
                      : `আর ${toBanglaDigits(progress.remainingDays)} দিন বাকি। এখন শুধু প্রিভিউ দেখা যাবে — সনদে স্পষ্ট লেখা থাকবে এটি প্রিভিউ, সম্পন্ন নয়।`}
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
                    {progress.isComplete
                      ? "সনদ ডাউনলোড করুন (PNG)"
                      : "সনদের প্রিভিউ ডাউনলোড করুন (এখনো সম্পন্ন নয়)"}
                  </ActionButton>
                </div>
              ) : null}

              {pledge.serialLabel ? (
                <div className="space-y-4">
                  <canvas
                    ref={canvasRef}
                    width={PLEDGE_CARD_W}
                    height={PLEDGE_CARD_H}
                    className="mx-auto w-full max-w-xs rounded-2xl border border-emerald-100 shadow-sm"
                    aria-label="অঙ্গীকার কার্ডের প্রিভিউ"
                  />
                  <ActionButton
                    onClick={() =>
                      canvasRef.current &&
                      downloadCanvas(canvasRef.current, "rijalul-fajr-pledge-card.png")
                    }
                    className="min-h-11 w-full rounded-xl bg-amber-600 px-5 py-2.5 font-semibold text-white hover:bg-amber-700"
                  >
                    কার্ড আবার ডাউনলোড করুন (PNG)
                  </ActionButton>
                </div>
              ) : null}
            </section>
          ) : (
            <StatusState
              variant="empty"
              title="এই device-এ কোনো অঙ্গীকার পাওয়া যায়নি"
              description="আপনি এখনো এই device থেকে অঙ্গীকার করেননি, অথবা তথ্য মুছে ফেলেছেন। অঙ্গীকার করলে এখানেই ৪০ দিনের অগ্রগতি দেখা যাবে, ইনশাআল্লাহ।"
              actionLabel="অঙ্গীকার করুন"
              actionHref="/pledge"
            />
          )}

          <section aria-labelledby="today-checkin-heading" className={cardClass}>
            <h2 id="today-checkin-heading" className="text-lg font-bold text-slate-950">
              আজকের চেক-ইন
            </h2>
            <p className="text-sm leading-[1.7] text-slate-700">
              {checkedInToday
                ? "আলহামদুলিল্লাহ! আজকের স্ব-প্রতিবেদিত চেক-ইন এই device-এ করা আছে।"
                : "আজ এখনো এই device থেকে চেক-ইন করা হয়নি। এটি স্ব-প্রতিবেদিত অংশগ্রহণ — যাচাইকৃত মসজিদ হাজিরা নয়।"}
            </p>
            <PendingLink
              href="/checkin"
              className="min-h-11 w-full rounded-xl bg-emerald-800 px-5 py-2.5 font-semibold text-white no-underline hover:bg-emerald-900"
            >
              {checkedInToday ? "চেক-ইন পৃষ্ঠা দেখুন" : "আজকের চেক-ইন করুন"}
            </PendingLink>
          </section>

          <section aria-labelledby="guardian-heading" className={cardClass}>
            <h2 id="guardian-heading" className="text-lg font-bold text-emerald-deep">
              অভিভাবক নিয়ন্ত্রণ কেন্দ্র
            </h2>
            <p className="rounded-xl border border-gold bg-cream px-4 py-3 text-sm leading-[1.8] text-ink">
              সম্পূর্ণ প্রাইভেট স্পেস: শিশুর কোনো তথ্য, লেবেল বা সিরিয়াল কখনোই পাবলিক ওয়ালে প্রকাশ হয় না।
              সন্তানের ফজরের অভ্যাস হোক নিরাপদ, আনন্দময় ও আপনার তত্ত্বাবধানে।
            </p>
            <ul className="space-y-2 text-sm leading-[1.8] text-text-muted">
              <li>✓ এশার পর দ্রুত ঘুম — ভোরে ওঠা সহজ হয়</li>
              <li>✓ আলোকিত রাস্তায় অভিভাবকের সঙ্গে সরাসরি মসজিদে যাতায়াত</li>
              <li>✓ কোনো তদারকিবিহীন মিটআপ নয়, ছবি/ফোন/ঠিকানা কখনো নয়</li>
            </ul>
            <PendingLink href="/safety" className={buttonClass("secondary", "w-full")}>
              সম্পূর্ণ অভিভাবক সহায়িকা পড়ুন
            </PendingLink>
          </section>

          <section aria-labelledby="privacy-heading" className={cardClass}>
            <h2 id="privacy-heading" className="text-lg font-bold text-emerald-deep">
              গোপনীয়তা ও সেটিংস
            </h2>
            <p className="text-sm leading-[1.8] text-text-muted">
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
                className="flex items-center justify-between gap-4 rounded-xl border border-border-sage bg-sage px-4 py-3"
              >
                <div>
                  <p className="font-semibold text-emerald-deep">{title}</p>
                  <p className="text-sm leading-[1.7] text-text-muted">{detail}</p>
                </div>
                <ActionButton
                  role="switch"
                  aria-checked={privacy[key]}
                  aria-label={title}
                  onClick={() => togglePrivacy(key)}
                  className={
                    privacy[key]
                      ? "min-h-11 shrink-0 rounded-full bg-emerald-deep px-4 py-2 text-sm font-semibold text-white"
                      : "min-h-11 shrink-0 rounded-full border border-border-sage bg-white px-4 py-2 text-sm font-semibold text-text-muted"
                  }
                >
                  {privacy[key] ? "চালু" : "বন্ধ"}
                </ActionButton>
              </div>
            ))}
            {privacy.fajrReminderNote ? (
              <p className="text-sm leading-[1.8] text-text-muted">
                মনে রাখুন: আজ রাতে তাড়াতাড়ি ঘুম, কাল ভোরে মসজিদ — নিজের ও আপনজনের পরকালের জন্য।
              </p>
            ) : null}
          </section>

          {pledge || checkin ? (
            <section aria-labelledby="device-data-heading" className={cardClass}>
              <h2 id="device-data-heading" className="text-lg font-bold text-slate-950">
                এই device-এর তথ্য
              </h2>
              <p className="text-sm leading-[1.7] text-slate-700">
                অঙ্গীকার ও চেক-ইনের তথ্য শুধু এই browser-এই থাকে। চাইলে যেকোনো সময় মুছে ফেলতে পারেন —
                মুছলে এই পৃষ্ঠায় আর অগ্রগতি দেখা যাবে না।
              </p>
              {confirmingClear ? (
                <div className="space-y-3">
                  <p className="font-semibold text-rose-900">
                    নিশ্চিত তো? এই device-এর অঙ্গীকার ও চেক-ইন তথ্য মুছে যাবে।
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <ActionButton
                      onClick={clearData}
                      className="min-h-11 rounded-xl bg-rose-700 px-5 py-2.5 font-semibold text-white hover:bg-rose-800"
                    >
                      হ্যাঁ, মুছে ফেলুন
                    </ActionButton>
                    <ActionButton
                      onClick={() => setConfirmingClear(false)}
                      className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 py-2.5 font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      বাতিল
                    </ActionButton>
                  </div>
                </div>
              ) : (
                <ActionButton
                  onClick={() => setConfirmingClear(true)}
                  className="min-h-11 rounded-xl border border-rose-300 bg-white px-5 py-2.5 font-semibold text-rose-800 hover:bg-rose-50"
                >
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
