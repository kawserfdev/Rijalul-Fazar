"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { StatusState } from "@/components/ui/StatusState";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass, Card } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";
import { districtNameBn } from "@/lib/districts";
import { toBanglaDigits } from "@/lib/date";
import { downloadCanvas } from "@/lib/canvas";
import { getOrCreateClientToken } from "@/lib/client-token";
import { saveDevicePledge } from "@/lib/device-dashboard";
import { DISTRICTS } from "@/lib/districts";
import { drawPledgeCard, PLEDGE_CARD_H, PLEDGE_CARD_W } from "@/lib/pledge-card";
import {
  PARTICIPANT_GROUP_ALLOWED_PRESETS,
  SAFE_PLEDGE_LABEL_PRESETS,
  type SafePledgeLabelPresetKey,
} from "@/lib/validation/labels";
import type { ParticipantGroup } from "@/types/database";

const GROUP_LABELS: Record<ParticipantGroup, string> = {
  child_with_guardian: "শিশু (অভিভাবকের সঙ্গে)",
  teen: "কিশোর",
  youth: "তরুণ",
  adult: "প্রাপ্তবয়স্ক",
  guardian: "অভিভাবক",
};

type PledgeResult = {
  mode: "demo" | "supabase";
  serialLabel: string | null;
  isPreviewSerial: boolean;
  // Null for child_with_guardian pledges (child date never returned).
  startDate: string | null;
};

const GROUP_ICONS: Record<ParticipantGroup, string> = {
  child_with_guardian: "child_care",
  teen: "school",
  youth: "directions_walk",
  adult: "person",
  guardian: "family_restroom",
};

const inputClass =
  "min-h-11 w-full rounded-md border border-border-sage bg-white px-4 py-2 focus:border-emerald-hover focus:outline-none";
const labelClass = "block text-sm font-semibold text-ink";

export function PledgeClient({
  initialMode,
  turnstileSiteKey = null,
}: {
  initialMode: "demo" | "supabase";
  turnstileSiteKey?: string | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [group, setGroup] = useState<ParticipantGroup>("youth");
  const [guardianConfirmed, setGuardianConfirmed] = useState(false);
  const [preset, setPreset] = useState<SafePledgeLabelPresetKey | "">("");
  const [districtCode, setDistrictCode] = useState("dhaka");
  const [upazilaCode, setUpazilaCode] = useState("");
  const [publicWall, setPublicWall] = useState(false);
  const [result, setResult] = useState<PledgeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);

  const isChild = group === "child_with_guardian";
  const allowedPresets = PARTICIPANT_GROUP_ALLOWED_PRESETS[group];
  const cardLabel = preset ? SAFE_PLEDGE_LABEL_PRESETS[preset] : GROUP_LABELS[group];

  const redraw = useCallback(() => {
    if (canvasRef.current && result?.serialLabel) {
      drawPledgeCard(canvasRef.current, {
        label: cardLabel,
        districtCode,
        serialLabel: result.serialLabel,
        startDate: result.startDate,
      });
    }
  }, [cardLabel, districtCode, result]);

  useEffect(() => {
    redraw();
    document.fonts?.ready.then(redraw).catch(() => undefined);
  }, [redraw]);

  async function submit() {
    if (turnstileSiteKey && !turnstileToken) {
      setError("নিরাপত্তা যাচাই সম্পন্ন করে আবার চেষ্টা করুন।");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/pledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantGroup: group,
          guardianConfirmed,
          displayLabelPreset: isChild || !preset ? null : preset,
          districtCode,
          upazilaCode: upazilaCode.trim() ? upazilaCode.trim().toLowerCase() : null,
          mosqueId: null,
          isPublicWallVisible: isChild ? false : publicWall,
          clientToken: getOrCreateClientToken(),
          turnstileToken,
        }),
      });
      const body = (await response.json()) as PledgeResult & {
        ok: boolean;
        messageBn?: string;
      };
      if (!response.ok || !body.ok) {
        setError(body.messageBn ?? "অঙ্গীকার জমা দেওয়া যায়নি। আবার চেষ্টা করুন।");
        return;
      }
      setResult(body);
      // Device-local dashboard record (no login). Child serial/label/
      // district are dropped inside saveDevicePledge.
      saveDevicePledge({
        participantGroup: group,
        startDate: body.startDate,
        serialLabel: body.serialLabel,
        isPreviewSerial: body.isPreviewSerial,
        label: isChild ? null : cardLabel,
        districtCode: isChild ? null : districtCode,
      });
    } catch {
      setError("নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    } finally {
      setSubmitting(false);
      if (turnstileSiteKey) {
        // Tokens are single-use: issue a fresh one for the next attempt.
        setTurnstileToken(null);
        setTurnstileReset((count) => count + 1);
      }
    }
  }

  const chipClass = (active: boolean) =>
    active
      ? "min-h-11 rounded-full bg-emerald-deep px-4 py-2 text-sm font-semibold text-white"
      : "min-h-11 rounded-full border border-border-sage bg-sage px-4 py-2 text-sm font-semibold text-emerald-deep hover:bg-cream";

  return (
    <div className="space-y-8">
      {/* 3._40_day_fajr_pledge: title + subtitle */}
      <div className="space-y-3">
        <Badge kind="gold">
          <Icon name="nights_stay" size={16} filled /> পরকালের পথে একটি ছোট্ট পদক্ষেপ
        </Badge>
        <h1 className="flex items-center gap-3 text-headline-lg-mobile text-emerald-deep sm:text-display-lg-mobile">
          <Icon name="event_available" size={36} className="text-emerald-deep" filled />
          ৪০ দিনের ফজর অঙ্গীকার
        </h1>
        <p className="max-w-2xl text-body-lg leading-[1.8] text-text-muted">
          আসুন, ধারাবাহিকভাবে ৪০ দিন ফজরের নামাজ আদায়ের অঙ্গীকার গ্রহণ করি। ভোরের আজান যখন পাড়া জুড়ে
          ভেসে আসে, তখন বিছানা ছাড়াটাই সবচেয়ে কঠিন — আবার সবচেয়ে সুন্দরও। নাম বা ব্যক্তিগত তথ্য লাগবে না;
          শুধু একটি নিরাপদ লেবেল, যাতে গোপনীয়তা অটুট থাকে।
        </p>
      </div>

      {initialMode === "demo" ? <DemoModeNote /> : null}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {/* Left: নতুন অঙ্গীকার গ্রহণ করুন (form card) */}
        <form
          className="space-y-5 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <h2 className="flex items-center gap-2 text-headline-md text-emerald-deep">
            <Icon name="edit_note" size={24} className="text-emerald-deep" />
            নতুন অঙ্গীকার গ্রহণ করুন
          </h2>

          <div className="space-y-2">
            <p className={`${labelClass} flex items-center gap-1.5`}>
              <Icon name="groups" size={18} className="text-emerald-deep" />
              অংশগ্রহণের ধরন
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="অংশগ্রহণকারীর ধরন">
              {(Object.keys(GROUP_LABELS) as ParticipantGroup[]).map((key) => (
                <ActionButton
                  key={key}
                  type="button"
                  aria-pressed={group === key}
                  onClick={() => {
                    setGroup(key);
                    setPreset("");
                    setPublicWall(false);
                    setGuardianConfirmed(false);
                  }}
                  className={chipClass(group === key)}
                >
                  <Icon name={GROUP_ICONS[key]} size={18} filled={group === key} />
                  {GROUP_LABELS[key]}
                </ActionButton>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="district" className={`${labelClass} flex items-center gap-1.5`}>
                <Icon name="location_on" size={18} className="text-emerald-deep" />
                জেলা
              </label>
              <select
                id="district"
                className={inputClass}
                value={districtCode}
                onChange={(event) => setDistrictCode(event.target.value)}
              >
                {DISTRICTS.map((district) => (
                  <option key={district.code} value={district.code}>
                    {district.nameBn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="upazila" className={`${labelClass} flex items-center gap-1.5`}>
                <Icon name="pin_drop" size={18} className="text-emerald-deep" />
                উপজেলা কোড (ঐচ্ছিক)
              </label>
              <input
                id="upazila"
                className={inputClass}
                value={upazilaCode}
                maxLength={60}
                pattern="[A-Za-z0-9_-]{2,60}"
                placeholder="যেমন: mirpur"
                onChange={(event) => setUpazilaCode(event.target.value)}
              />
            </div>
          </div>

          {!isChild ? (
            <>
              <div className="space-y-2">
                <p className={`${labelClass} flex items-center gap-1.5`}>
                  <Icon name="badge" size={18} className="text-emerald-deep" />
                  প্রদর্শনী লেবেল (শুধুমাত্র অনুমোদিত লেবেল, ঐচ্ছিক)
                </p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="কার্ডের লেবেল">
                  <ActionButton
                    type="button"
                    aria-pressed={preset === ""}
                    onClick={() => setPreset("")}
                    className={chipClass(preset === "")}
                  >
                    <Icon name="label_off" size={18} />
                    লেবেল ছাড়া
                  </ActionButton>
                  {allowedPresets.map((key) => (
                    <ActionButton
                      key={key}
                      type="button"
                      aria-pressed={preset === key}
                      onClick={() => setPreset(key)}
                      className={chipClass(preset === key)}
                    >
                      <Icon name="favorite" size={16} filled={preset === key} />
                      {SAFE_PLEDGE_LABEL_PRESETS[key]}
                    </ActionButton>
                  ))}
                </div>
              </div>
              <label className="flex min-h-11 items-start gap-3 rounded-card border border-border-sage bg-sage px-4 py-3 text-sm leading-[1.7] text-ink">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0"
                  checked={publicWall}
                  onChange={(event) => setPublicWall(event.target.checked)}
                />
                <span className="flex items-start gap-2">
                  <Icon
                    name="diversity_3"
                    size={20}
                    className="mt-0.5 shrink-0 text-emerald-deep"
                  />
                  কমিউনিটি অঙ্গীকার দেয়ালে প্রদর্শন করতে সম্মত আছি।
                </span>
              </label>
            </>
          ) : (
            /* 3.1_guardian_consent: shield card + check_circle list + consent */
            <div className="space-y-4 rounded-card border-2 border-gold bg-cream p-5">
              <h3 className="flex items-center gap-2 text-title-sm text-emerald-deep">
                <Icon name="shield" size={24} className="text-emerald-deep" filled />
                শিশু সুরক্ষা ও গোপনীয়তা
              </h3>
              <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Icon name="verified_user" size={18} className="text-emerald-deep" filled />
                অভিভাবকের সম্মতি ও নিরাপত্তা নিশ্চিতকরণ
              </p>
              <ul className="space-y-2 text-sm leading-[1.7] text-ink">
                {[
                  "শিশুর কোনো নাম, ছবি বা ব্যক্তিগত পরিচয় পাবলিক ওয়ালে প্রকাশ করা হবে না।",
                  "শিশুর অঙ্গীকার, সিরিয়াল নম্বর, লেবেল ও এলাকা পাবলিক বা শেয়ারযোগ্য হবে না।",
                  "কোনো লিডারবোর্ড বা প্রতিযোগিতা থাকবে না।",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <Icon
                      name="check_circle"
                      size={18}
                      className="mt-0.5 shrink-0 text-emerald-success"
                      filled
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <label className="flex min-h-11 items-start gap-3 rounded-card border border-border-sage bg-white px-4 py-3 text-sm leading-[1.8] text-ink">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0"
                  checked={guardianConfirmed}
                  onChange={(event) => setGuardianConfirmed(event.target.checked)}
                />
                <span>
                  আমি অভিভাবক হিসেবে নিশ্চিত করছি যে শিশুটি আমার সরাসরি তত্ত্বাবধানে ফজরের নামাজে
                  অংশগ্রহণ করবে — আমার হাত ধরেই মসজিদে যাবে, ইনশাআল্লাহ।
                </span>
              </label>
              <p className="flex items-start gap-2 text-sm leading-[1.7] text-text-muted">
                <Icon name="info" size={18} className="mt-0.5 shrink-0" />
                দ্রষ্টব্য: অভিভাবকের এই সম্মতি একটি নৈতিক নিশ্চিতকরণ; এটি কোনো কারিগরি ভেরিফিকেশন নয়।
                কমিউনিটি ওয়ালে প্রদর্শন শিশুদের জন্য স্বয়ংক্রিয়ভাবে বন্ধ।
                <Icon name="lock" size={16} className="mt-1 shrink-0" />
              </p>
            </div>
          )}

          {error ? (
            <StatusState variant="error" title="অঙ্গীকার জমা হয়নি" description={error} />
          ) : null}

          <TurnstileWidget
            siteKey={turnstileSiteKey}
            onToken={setTurnstileToken}
            resetSignal={turnstileReset}
          />

          <ActionButton
            type="submit"
            pending={submitting}
            disabled={
              (isChild && !guardianConfirmed) || (turnstileSiteKey !== null && !turnstileToken)
            }
            className={buttonClass("primary", "w-full text-base")}
          >
            <Icon name="event_available" size={20} filled />
            ৪০ দিনের অঙ্গীকার গ্রহণ করুন
            <Icon name="arrow_forward" size={20} />
          </ActionButton>
          <p className="flex items-center justify-center gap-1.5 text-center text-sm text-text-muted">
            <Icon name="alarm" size={16} />
            অ্যালার্মটা আজ রাতেই দিয়ে রাখুন — ফজর আপনার জন্য অপেক্ষা করবে না, কিন্তু রহমত অপেক্ষা করে।
          </p>
        </form>

        {/* Right: pledge card preview / 3.2 success + 40-day tracker */}
        <div className="space-y-4">
          {result ? (
            <>
              <div className="space-y-3 rounded-card border border-border-sage bg-white p-5 text-center shadow-card sm:p-6">
                <span className="relative inline-flex">
                  <Icon name="nights_stay" size={48} className="text-gold" filled />
                  <Icon
                    name="check_circle"
                    size={24}
                    className="absolute -bottom-1 -right-2 text-emerald-success"
                    filled
                  />
                </span>
                <h2 className="text-headline-md text-emerald-deep">
                  মাশাআল্লাহ! আপনার ৪০ দিনের ফজর অঙ্গীকার সম্পন্ন হয়েছে
                </h2>
                <p className="text-sm leading-[1.8] text-text-muted">
                  আল্লাহ্ তাআলা আপনার নিয়ত কবুল করুন এবং আগামী ৪০ দিন নিয়মিত ফজরের নামাজ আদায়ের তাওফিক
                  দান করুন।
                </p>
                <p className="text-sm font-semibold text-ink">
                  {result.serialLabel
                    ? result.isPreviewSerial
                      ? `ডেমো প্রিভিউ সিরিয়াল: ${result.serialLabel} — এটি আসল বৈশ্বিক সিরিয়াল নয়।`
                      : `আপনার সিরিয়াল: ${result.serialLabel}`
                    : "শিশুদের সিরিয়াল প্রকাশ্যে শেয়ার করা হয় না।"}
                </p>
              </div>
              {result.serialLabel ? (
                <>
                  <canvas
                    ref={canvasRef}
                    width={PLEDGE_CARD_W}
                    height={PLEDGE_CARD_H}
                    className="w-full rounded-card border border-border-sage shadow-card"
                    aria-label="অঙ্গীকার কার্ডের প্রিভিউ"
                  />
                  <ActionButton
                    onClick={() =>
                      canvasRef.current &&
                      downloadCanvas(canvasRef.current, "rijalul-fajr-pledge-card.png")
                    }
                    className={buttonClass("primary", "w-full")}
                  >
                    <Icon name="download" size={20} />
                    কার্ড ডাউনলোড করুন (PNG)
                  </ActionButton>
                  <ActionButton
                    onClick={() => {
                      const text =
                        "আলহামদুলিল্লাহ, আমি ৪০ দিনের ফজর অঙ্গীকার করেছি। আপনিও আসুন — রিজালুল ফজর";
                      if (navigator.share) {
                        void navigator.share({ title: "রিজালুল ফজর", text }).catch(() => undefined);
                      } else {
                        void navigator.clipboard?.writeText(text).catch(() => undefined);
                      }
                    }}
                    className={buttonClass("secondary", "w-full")}
                  >
                    <Icon name="share" size={20} />
                    শেয়ার করুন — আপনজনকে আমন্ত্রণ জানান
                  </ActionButton>
                </>
              ) : (
                /* 3.2 State B: child private view */
                <div className="space-y-4 rounded-card border-2 border-gold bg-cream p-5 sm:p-6">
                  <h3 className="flex items-center gap-2 text-title-sm text-emerald-deep">
                    <Icon name="lock" size={22} className="text-emerald-deep" filled />
                    শিশু সুরক্ষা মোড সক্রিয়
                  </h3>
                  <p className="text-sm leading-[1.8] text-ink">
                    শিশু সুরক্ষা ও গোপনীয়তা রক্ষার্থে শিশুর সিরিয়াল নম্বর, এলাকা ও তারিখ পাবলিক বা
                    শেয়ারযোগ্য নয়।
                  </p>
                  <div className="grid grid-cols-3 gap-3 rounded-card border border-border-sage bg-white p-4 text-center">
                    {(
                      [
                        ["visibility_off", "পাবলিক ওয়াল", "লুকানো"],
                        ["tag", "সিরিয়াল নম্বর", "প্রাইভেট"],
                        ["location_off", "অবস্থান", "গোপনীয়"],
                      ] as const
                    ).map(([icon, label, value]) => (
                      <div key={label}>
                        <Icon name={icon} size={20} className="text-emerald-deep" />
                        <p className="text-xs text-text-muted">{label}</p>
                        <p className="font-semibold text-emerald-deep">{value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <PendingLink href="/my" className={buttonClass("gold", "w-full")}>
                <Icon name="monitoring" size={20} />
                আমার ব্যক্তিগত ট্র্যাকারে যান
                <Icon name="arrow_forward" size={18} />
              </PendingLink>
            </>
          ) : (
            <Card tone="cream" className="border-2 !border-gold">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Icon name="mosque" size={36} className="text-emerald-deep" filled />
                  <div>
                    <p className="text-lg font-bold text-emerald-deep">রিজালুল ফজর</p>
                    <p className="text-sm text-text-muted">
                      {isChild
                        ? "শিশু সুরক্ষা মোড — সিরিয়াল গোপনীয়"
                        : "অঙ্গীকারের পর সিরিয়ালসহ কার্ড পাবেন"}
                    </p>
                  </div>
                </div>
                <Badge kind="gold">৪০ দিনের অঙ্গীকার</Badge>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 rounded-card border border-border-sage bg-white p-4 text-center">
                <div>
                  <Icon name="badge" size={20} className="text-emerald-deep" />
                  <p className="text-xs text-text-muted">প্রদর্শনী লেবেল</p>
                  <p className="font-semibold text-emerald-deep">
                    {isChild ? "গোপনীয়" : cardLabel}
                  </p>
                </div>
                <div>
                  <Icon name="location_on" size={20} className="text-emerald-deep" />
                  <p className="text-xs text-text-muted">এলাকা</p>
                  <p className="font-semibold text-ink">
                    {isChild ? "গোপনীয়" : districtNameBn(districtCode)}
                  </p>
                </div>
                <div>
                  <Icon name="monitoring" size={20} className="text-emerald-deep" />
                  <p className="text-xs text-text-muted">অগ্রগতি</p>
                  <p className="font-semibold text-emerald-deep">
                    {toBanglaDigits(0)} / {toBanglaDigits(40)} দিন
                  </p>
                </div>
              </div>
              <p className="mt-4 flex items-start gap-2 text-sm leading-[1.8] text-text-muted">
                <Icon name="favorite" size={18} className="mt-0.5 shrink-0 text-gold" filled />
                {isChild
                  ? "শিশুর সিরিয়াল, লেবেল ও এলাকা কখনো প্রকাশ বা সংরক্ষণ করা হয় না — এই কার্ড শুধু অভিভাবকের মনের শান্তির জন্য।"
                  : "ইবাদতে ইখলাস, অংশগ্রহণে উৎসাহ। কার্ডটা ফোনের ওয়ালপেপার করে রাখুন; ঘুম ভাঙলেই মনে পড়বে, কেন জেগেছিলেন।"}
              </p>
            </Card>
          )}

          {/* 40-day habit tracker dots (visual; tracking lives in /my) */}
          <Card>
            <h2 className="flex items-center gap-2 text-title-sm text-emerald-deep">
              <Icon name="calendar_month" size={22} className="text-emerald-deep" />
              ৪০ দিনের অভ্যাস ট্র্যাকার
            </h2>
            <div
              className="mt-3 grid grid-cols-10 gap-1.5"
              role="img"
              aria-label="৪০ দিনের ট্র্যাকার, এখনো শুরু হয়নি"
            >
              {Array.from({ length: 40 }, (_, i) => (
                <span
                  key={i}
                  className="flex aspect-square items-center justify-center rounded-full border border-border-sage bg-sage text-[10px] font-semibold text-text-muted"
                >
                  {toBanglaDigits(i + 1)}
                </span>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <PendingLink href="/my" className={buttonClass("secondary")}>
                <Icon name="monitoring" size={18} /> আমার ট্র্যাকার
              </PendingLink>
              <PendingLink href="/safety" className={buttonClass("quiet")}>
                <Icon name="shield" size={18} /> গোপনীয়তা ও নিরাপত্তা
              </PendingLink>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
