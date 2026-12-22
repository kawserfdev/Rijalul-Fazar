"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { StatusState } from "@/components/ui/StatusState";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass, Card } from "@/components/ui/design";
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

const inputClass =
  "min-h-11 w-full rounded-xl border border-emerald-100 bg-white px-4 py-2 focus:border-emerald-700 focus:outline-none";
const labelClass = "block text-sm font-semibold text-slate-950";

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

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Badge kind="gold">পরকালের পথে একটি ছোট্ট পদক্ষেপ</Badge>
        <h1 className="text-3xl font-bold leading-snug text-emerald-deep sm:text-4xl">
          ৪০ দিনের ফজর অঙ্গীকার
        </h1>
        <p className="max-w-2xl leading-[1.8] text-text-muted">
          ভোরের আজান যখন পাড়া জুড়ে ভেসে আসে, তখন বিছানা ছাড়াটাই সবচেয়ে কঠিন — আবার সবচেয়ে সুন্দরও।
          নিজের জন্য, বাবা-মা আর আপনজনদের পরকালের কল্যাণের দোয়া নিয়ে আজ থেকেই শুরু করুন। নাম বা ব্যক্তিগত
          তথ্য লাগবে না; শুধু একটি নিরাপদ লেবেল, যাতে গোপনীয়তা অটুট থাকে।
        </p>
      </div>

      {initialMode === "demo" ? <DemoModeNote /> : null}

      <div className="grid gap-8 md:grid-cols-2">
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="space-y-2">
            <p className={labelClass}>অংশগ্রহণকারীর ধরন</p>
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
                  className={
                    group === key
                      ? "min-h-11 rounded-full bg-emerald-deep px-4 py-2 text-sm font-semibold text-white"
                      : "min-h-11 rounded-full border border-border-sage bg-sage px-4 py-2 text-sm font-semibold text-emerald-deep hover:bg-cream"
                  }
                >
                  {GROUP_LABELS[key]}
                </ActionButton>
              ))}
            </div>
          </div>

          {isChild ? (
            <label className="flex min-h-11 items-start gap-3 rounded-card border-2 border-gold bg-cream px-4 py-3 text-sm leading-[1.8] text-ink">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0"
                checked={guardianConfirmed}
                onChange={(event) => setGuardianConfirmed(event.target.checked)}
              />
              <span>
                আমি অভিভাবক হিসেবে নিশ্চিত করছি — আমার সন্তান আমার হাত ধরেই মসজিদে যাবে, ইনশাআল্লাহ।
                শিশুর নাম, ছবি বা কোনো তথ্য এখানে নেওয়া হয় না।
              </span>
            </label>
          ) : null}

          {!isChild ? (
            <>
              <div className="space-y-2">
                <p className={labelClass}>কার্ডের লেবেল (ঐচ্ছিক, শুধু অনুমোদিত লেবেল)</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="কার্ডের লেবেল">
                  <ActionButton
                    type="button"
                    aria-pressed={preset === ""}
                    onClick={() => setPreset("")}
                    className={
                      preset === ""
                        ? "min-h-11 rounded-full bg-emerald-deep px-4 py-2 text-sm font-semibold text-white"
                        : "min-h-11 rounded-full border border-border-sage bg-sage px-4 py-2 text-sm font-semibold text-emerald-deep hover:bg-cream"
                    }
                  >
                    লেবেল ছাড়া
                  </ActionButton>
                  {allowedPresets.map((key) => (
                    <ActionButton
                      key={key}
                      type="button"
                      aria-pressed={preset === key}
                      onClick={() => setPreset(key)}
                      className={
                        preset === key
                          ? "min-h-11 rounded-full bg-emerald-deep px-4 py-2 text-sm font-semibold text-white"
                          : "min-h-11 rounded-full border border-border-sage bg-sage px-4 py-2 text-sm font-semibold text-emerald-deep hover:bg-cream"
                      }
                    >
                      {SAFE_PLEDGE_LABEL_PRESETS[key]}
                    </ActionButton>
                  ))}
                </div>
              </div>
              <label className="flex min-h-11 items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-[1.7] text-slate-800">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0"
                  checked={publicWall}
                  onChange={(event) => setPublicWall(event.target.checked)}
                />
                <span>আমার অঙ্গীকারটি প্রকাশ্য অঙ্গীকার ওয়ালে লেবেলসহ দেখানো যাবে।</span>
              </label>
            </>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="district" className={labelClass}>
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
              <label htmlFor="upazila" className={labelClass}>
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
            ৪০ দিনের অঙ্গীকার করুন →
          </ActionButton>
          <p className="text-center text-sm text-text-muted">
            অ্যালার্মটা আজ রাতেই দিয়ে রাখুন — ফজর আপনার জন্য অপেক্ষা করবে না, কিন্তু রহমত অপেক্ষা করে।
          </p>
        </form>

        <div className="space-y-4">
          {result ? (
            <>
              <StatusState
                variant="success"
                title="মাশাআল্লাহ! অঙ্গীকার জমা হয়েছে"
                description={
                  result.serialLabel
                    ? result.isPreviewSerial
                      ? `ডেমো প্রিভিউ সিরিয়াল: ${result.serialLabel} — এটি আসল বৈশ্বিক সিরিয়াল নয়।`
                      : `আপনার সিরিয়াল: ${result.serialLabel}`
                    : "শিশুদের সিরিয়াল প্রকাশ্যে শেয়ার করা হয় না।"
                }
              />
              <PendingLink href="/my" className={buttonClass("gold", "w-full")}>
                আমার অগ্রগতি দেখুন
              </PendingLink>
              {result.serialLabel ? (
                <>
                  <canvas
                    ref={canvasRef}
                    width={PLEDGE_CARD_W}
                    height={PLEDGE_CARD_H}
                    className="w-full rounded-2xl border border-emerald-100 shadow-sm"
                    aria-label="অঙ্গীকার কার্ডের প্রিভিউ"
                  />
                  <ActionButton
                    onClick={() =>
                      canvasRef.current &&
                      downloadCanvas(canvasRef.current, "rijalul-fajr-pledge-card.png")
                    }
                    className={buttonClass("primary", "w-full")}
                  >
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
                    আপনজনকে আমন্ত্রণ জানান
                  </ActionButton>
                </>
              ) : null}
            </>
          ) : (
            <Card tone="cream" className="border-2 !border-gold">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-bold text-emerald-deep">রিজালুল ফজর</p>
                  <p className="text-sm text-text-muted">
                    {isChild
                      ? "শিশু সুরক্ষা মোড — সিরিয়াল গোপনীয়"
                      : "অঙ্গীকারের পর সিরিয়ালসহ কার্ড পাবেন"}
                  </p>
                </div>
                <Badge kind="gold">৪০ দিনের অঙ্গীকার</Badge>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 rounded-card border border-border-sage bg-white p-4 text-center">
                <div>
                  <p className="text-xs text-text-muted">লেবেল</p>
                  <p className="font-semibold text-emerald-deep">
                    {isChild ? "গোপনীয়" : cardLabel}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">এলাকা</p>
                  <p className="font-semibold text-ink">
                    {isChild ? "গোপনীয়" : districtNameBn(districtCode)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">অগ্রগতি</p>
                  <p className="font-semibold text-emerald-deep">
                    {toBanglaDigits(0)} / {toBanglaDigits(40)} দিন
                  </p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-[1.8] text-text-muted">
                {isChild
                  ? "শিশুর সিরিয়াল, লেবেল ও এলাকা কখনো প্রকাশ বা সংরক্ষণ করা হয় না — এই কার্ড শুধু অভিভাবকের মনের শান্তির জন্য।"
                  : "কার্ডটা ফোনের ওয়ালপেপার করে রাখুন; ঘুম ভাঙলেই মনে পড়বে, কেন জেগেছিলেন।"}
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
