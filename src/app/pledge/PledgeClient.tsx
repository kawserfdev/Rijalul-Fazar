"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { StatusState } from "@/components/ui/StatusState";
import { COLORS, downloadCanvas, drawWrappedText, font } from "@/lib/canvas";
import { getOrCreateClientToken } from "@/lib/client-token";
import { formatDateBn } from "@/lib/date";
import { DISTRICTS, districtNameBn } from "@/lib/districts";
import {
  PARTICIPANT_GROUP_ALLOWED_PRESETS,
  SAFE_PLEDGE_LABEL_PRESETS,
  type SafePledgeLabelPresetKey,
} from "@/lib/validation/labels";
import type { ParticipantGroup } from "@/types/database";

const CARD_W = 1080;
const CARD_H = 1920;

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

function drawCard(
  canvas: HTMLCanvasElement,
  args: { label: string; districtCode: string; serialLabel: string; startDate: string | null }
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.fillStyle = COLORS.deep;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = COLORS.amber;
  ctx.fillRect(0, 0, CARD_W, 18);
  ctx.fillRect(0, CARD_H - 18, CARD_W, 18);

  const cx = CARD_W / 2;
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.amberSoft;
  ctx.font = font(600, 52);
  ctx.fillText("রিজালুল ফজর", cx, 240);

  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 88);
  let y = drawWrappedText(ctx, "৪০ দিনের ফজর অঙ্গীকার", cx, 420, 920, 120);

  ctx.font = font(600, 64);
  ctx.fillStyle = COLORS.amberSoft;
  y = drawWrappedText(ctx, args.label, cx, y + 60, 920, 88);

  ctx.font = font(500, 52);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`জেলা: ${districtNameBn(args.districtCode)}`, cx, y + 60);
  if (args.startDate) {
    ctx.fillText(`শুরু: ${formatDateBn(args.startDate)}`, cx, y + 150);
  }

  ctx.fillStyle = COLORS.teal;
  ctx.beginPath();
  ctx.roundRect(90, 1180, CARD_W - 180, 220, 32);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 72);
  ctx.fillText(args.serialLabel, cx, 1320);

  ctx.font = font(600, 44);
  ctx.fillText("ছোট শিশুদের অভিভাবকের সঙ্গে আনুন", cx, CARD_H - 260);
  ctx.fillText("এশার পরপরই ঘুমানোর অভ্যাস গড়ুন", cx, CARD_H - 190);
  ctx.fillStyle = COLORS.amberSoft;
  ctx.font = font(500, 38);
  ctx.fillText("বিনামূল্যে · অরাজনৈতিক · গোপনীয়তা-সচেতন", cx, CARD_H - 110);
}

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
      drawCard(canvasRef.current, {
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
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">৪০ দিনের ফজর অঙ্গীকার</h1>
        <p className="leading-[1.7] text-slate-700">
          নাম বা ব্যক্তিগত তথ্য ছাড়াই অঙ্গীকার করুন। প্রকাশ্য লেবেল হিসেবে শুধু নিরাপদ পূর্বনির্ধারিত লেবেল
          ব্যবহার হয়, যাতে কারো গোপনীয়তা প্রকাশ না পায়।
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
          <div>
            <label htmlFor="group" className={labelClass}>
              অংশগ্রহণকারীর ধরন
            </label>
            <select
              id="group"
              className={inputClass}
              value={group}
              onChange={(event) => {
                setGroup(event.target.value as ParticipantGroup);
                setPreset("");
                setPublicWall(false);
              }}
            >
              {(Object.keys(GROUP_LABELS) as ParticipantGroup[]).map((key) => (
                <option key={key} value={key}>
                  {GROUP_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          {isChild ? (
            <label className="flex min-h-11 items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-[1.7] text-amber-950">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0"
                checked={guardianConfirmed}
                onChange={(event) => setGuardianConfirmed(event.target.checked)}
              />
              <span>আমি অভিভাবক হিসেবে নিশ্চিত করছি, শিশুটি আমার সঙ্গে মসজিদে যাবে।</span>
            </label>
          ) : null}

          {!isChild ? (
            <>
              <div>
                <label htmlFor="preset" className={labelClass}>
                  কার্ডের লেবেল (ঐচ্ছিক)
                </label>
                <select
                  id="preset"
                  className={inputClass}
                  value={preset}
                  onChange={(event) =>
                    setPreset(event.target.value as SafePledgeLabelPresetKey | "")
                  }
                >
                  <option value="">লেবেল ছাড়া</option>
                  {allowedPresets.map((key) => (
                    <option key={key} value={key}>
                      {SAFE_PLEDGE_LABEL_PRESETS[key]}
                    </option>
                  ))}
                </select>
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

          <button
            type="submit"
            disabled={
              submitting ||
              (isChild && !guardianConfirmed) ||
              (turnstileSiteKey !== null && !turnstileToken)
            }
            className="min-h-11 w-full rounded-xl bg-emerald-800 px-5 py-2.5 font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "জমা হচ্ছে…" : "অঙ্গীকার করুন"}
          </button>
        </form>

        <div className="space-y-4">
          {result ? (
            <>
              <StatusState
                variant="success"
                title="আলহামদুলিল্লাহ, অঙ্গীকার জমা হয়েছে"
                description={
                  result.serialLabel
                    ? result.isPreviewSerial
                      ? `ডেমো প্রিভিউ সিরিয়াল: ${result.serialLabel} — এটি আসল বৈশ্বিক সিরিয়াল নয়।`
                      : `আপনার সিরিয়াল: ${result.serialLabel}`
                    : "শিশুদের সিরিয়াল প্রকাশ্যে শেয়ার করা হয় না।"
                }
              />
              {result.serialLabel ? (
                <>
                  <canvas
                    ref={canvasRef}
                    width={CARD_W}
                    height={CARD_H}
                    className="w-full rounded-2xl border border-emerald-100 shadow-sm"
                    aria-label="অঙ্গীকার কার্ডের প্রিভিউ"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      canvasRef.current &&
                      downloadCanvas(canvasRef.current, "rijalul-fajr-pledge-card.png")
                    }
                    className="min-h-11 w-full rounded-xl bg-amber-600 px-5 py-2.5 font-semibold text-white hover:bg-amber-700"
                  >
                    কার্ড ডাউনলোড করুন (PNG)
                  </button>
                </>
              ) : null}
            </>
          ) : (
            <StatusState
              variant="empty"
              title="কার্ড এখনো তৈরি হয়নি"
              description="অঙ্গীকার জমা দিলে এখানে সিরিয়ালসহ কার্ড দেখা যাবে।"
            />
          )}
        </div>
      </div>
    </div>
  );
}
