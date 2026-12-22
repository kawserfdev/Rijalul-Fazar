"use client";

import { useCallback, useEffect, useState } from "react";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { StatusState } from "@/components/ui/StatusState";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { getOrCreateClientToken } from "@/lib/client-token";
import { recordDeviceCheckin } from "@/lib/device-dashboard";
import { formatDateBn, toBanglaDigits } from "@/lib/date";
import { Badge, buttonClass, Card } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";
import { DISTRICTS, districtNameBn } from "@/lib/districts";
import { BangladeshVectorMap } from "@/components/map/BangladeshVectorMap";
import { QR_NOT_VERIFIED_BN } from "@/lib/phase3";
import type { QrMosque } from "@/lib/phase3.server";

type TrendDay = { date: string; selfReportedCount: number; suppressed: boolean };
type DistrictTotal = {
  districtCode: string;
  selfReportedCount: number;
  suppressed: boolean;
};

/** Defensive parsing: a malformed API payload must never crash render. */
export function sanitizeTotals(value: unknown): DistrictTotal[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const e = entry as Record<string, unknown>;
    if (typeof e.districtCode !== "string") return [];
    return [
      {
        districtCode: e.districtCode,
        selfReportedCount:
          typeof e.selfReportedCount === "number" && Number.isFinite(e.selfReportedCount)
            ? e.selfReportedCount
            : 0,
        suppressed: e.suppressed === true,
      },
    ];
  });
}

export function sanitizeTrends(value: unknown): TrendDay[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const e = entry as Record<string, unknown>;
    if (typeof e.date !== "string") return [];
    return [
      {
        date: e.date,
        selfReportedCount:
          typeof e.selfReportedCount === "number" && Number.isFinite(e.selfReportedCount)
            ? e.selfReportedCount
            : 0,
        suppressed: e.suppressed === true,
      },
    ];
  });
}

const inputClass =
  "min-h-11 w-full rounded-md border border-border-sage bg-white px-4 py-2 focus:border-emerald-hover focus:outline-none";
const labelClass = "block text-sm font-semibold text-ink";

export function CheckinClient({
  initialMode,
  turnstileSiteKey = null,
  qrMosque = null,
}: {
  initialMode: "demo" | "supabase";
  turnstileSiteKey?: string | null;
  qrMosque?: QrMosque | null;
}) {
  const [districtCode, setDistrictCode] = useState(qrMosque?.districtCode ?? "dhaka");
  const [upazilaCode, setUpazilaCode] = useState(qrMosque?.upazilaCode ?? "");
  const [totals, setTotals] = useState<DistrictTotal[]>([]);
  const [trends, setTrends] = useState<TrendDay[]>([]);
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [mode, setMode] = useState<"demo" | "supabase" | null>(initialMode);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);

  const loadTotals = useCallback(async () => {
    try {
      const response = await fetch("/api/checkin", { cache: "no-store" });
      const body = (await response.json()) as {
        ok: boolean;
        mode: "demo" | "supabase";
        totals: DistrictTotal[];
        trends?: TrendDay[];
      };
      if (body.ok) {
        setMode(body.mode);
        setTotals(sanitizeTotals(body.totals));
        setTrends(sanitizeTrends(body.trends));
      }
    } catch {
      setError("আজকের তথ্য লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/checkin", { cache: "no-store" })
      .then((response) => response.json())
      .then((body) => {
        if (!cancelled && body.ok) {
          setMode(body.mode);
          setTotals(sanitizeTotals(body.totals));
          setTrends(sanitizeTrends(body.trends));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("তথ্য লোড করা যায়নি।");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit() {
    if (turnstileSiteKey && !turnstileToken) {
      setError("নিরাপত্তা যাচাই সম্পন্ন করে আবার চেষ্টা করুন।");
      return;
    }
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          districtCode,
          upazilaCode: upazilaCode.trim().toLowerCase(),
          mosqueId: qrMosque?.id ?? null,
          pledgeId: null,
          source: qrMosque ? "qr" : "web",
          clientToken: getOrCreateClientToken(),
          turnstileToken,
        }),
      });
      const body = (await response.json()) as {
        ok: boolean;
        alreadyCheckedIn?: boolean;
        messageBn?: string;
      };
      if (!response.ok || !body.ok) {
        setError(body.messageBn ?? "চেক-ইন করা যায়নি। আবার চেষ্টা করুন।");
        return;
      }
      // Device-local record for the /my dashboard (date only).
      recordDeviceCheckin();
      setMessage(
        body.alreadyCheckedIn
          ? "আজকের চেক-ইন ইতিমধ্যেই করা আছে। আলহামদুলিল্লাহ!"
          : "আলহামদুলিল্লাহ! আজকের ফজর চেক-ইন সম্পন্ন হয়েছে।"
      );
      await loadTotals();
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

  const totalByCode = new Map(totals.map((entry) => [entry.districtCode, entry]));

  const selectedEntry = selectedDistrict ? totalByCode.get(selectedDistrict) : undefined;
  const districtCounts: Record<string, number | null> = {};
  for (const entry of totals) {
    districtCounts[entry.districtCode] = entry.suppressed ? null : entry.selfReportedCount;
  }

  return (
    <div className="space-y-8">
      {/* 2._live_fajr_map: title + subtitle + suppression banner */}
      <div className="space-y-3">
        <Badge kind="gold">
          <Icon name="map" size={16} filled /> লাইভ ফজর ম্যাপ
        </Badge>
        <h1 className="flex items-center gap-3 text-headline-lg-mobile text-emerald-deep sm:text-display-lg-mobile">
          <Icon name="mosque" size={36} className="text-emerald-deep" filled />
          আজকের ফজর চেক-ইন
        </h1>
        <p className="max-w-2xl text-body-lg leading-[1.8] text-text-muted">
          সারাদেশের জেলা ও উপজেলাভিত্তিক ফজরের অংশগ্রহণের সৎ ছবি। এটি স্ব-প্রতিবেদিত অংশগ্রহণ — যাচাইকৃত
          মসজিদ হাজিরা নয়। ব্যক্তিগত র‍্যাংকিং নেই, শুধু জেলাভিত্তিক সম্মিলিত সংখ্যা।
        </p>
        <p className="flex items-center gap-2 rounded-card border border-border-sage bg-cream px-4 py-3 text-sm font-semibold text-ink">
          <Icon name="verified_user" size={20} className="shrink-0 text-emerald-deep" filled />
          তথ্য দেখাতে ন্যূনতম সংখ্যা প্রয়োজন — ছোট সংখ্যা গোপনীয়তার জন্য লুকানো থাকে (Threshold
          Suppression)।
        </p>
      </div>

      {mode === "demo" ? <DemoModeNote /> : null}

      {/* District participation map card */}
      <section
        aria-labelledby="district-totals-heading"
        className="space-y-4 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="district-totals-heading"
            className="flex items-center gap-2 text-headline-md text-emerald-deep"
          >
            <Icon name="map" size={24} className="text-emerald-deep" filled />
            বাংলাদেশ জেলাভিত্তিক অংশগ্রহণ
          </h2>
          <Badge kind="verified">
            <Icon name="location_on" size={14} />
            {toBanglaDigits(DISTRICTS.length)} জেলা
          </Badge>
        </div>
        {loading ? (
          <StatusState
            variant="loading"
            title="তথ্য লোড হচ্ছে"
            description="আজকের জেলাভিত্তিক সংখ্যা আনা হচ্ছে।"
          />
        ) : (
          <>
            {totals.length === 0 ? (
              <StatusState
                variant="empty"
                title="আজ এখনো কোনো চেক-ইন নেই"
                description="প্রথম চেক-ইনটি আপনিই করুন। কোনো কাল্পনিক সংখ্যা দেখানো হয় না।"
              />
            ) : null}
            <div className="mx-auto w-full max-w-xl">
              <BangladeshVectorMap
                districtCounts={districtCounts}
                selectedCode={selectedDistrict}
                hideDetail
                onSelect={(code) => {
                  setSelectedDistrict(code);
                  setDistrictCode(code);
                }}
              />
            </div>
            <p className="text-xs leading-[1.7] text-text-muted">
              জেলায় চাপ দিলে বিবরণ দেখা যাবে। রং আজকের স্ব-প্রতিবেদিত অংশগ্রহণ অনুযায়ী; ছোট সংখ্যা (১–৪)
              গোপনীয়তার জন্য প্রকাশ করা হয় না।
            </p>

            {/* 2.2_area_detail_drawer: selected area summary */}
            {selectedDistrict ? (
              <div className="space-y-4 rounded-card border border-gold bg-cream p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-text-muted">
                      <Icon name="pin_drop" size={14} /> নির্বাচিত এলাকা
                    </p>
                    <h3 className="flex items-center gap-2 text-headline-md text-emerald-deep">
                      <Icon name="location_on" size={24} className="text-emerald-deep" filled />
                      {districtNameBn(selectedDistrict)} জেলা — আজকের চিত্র
                    </h3>
                  </div>
                  <ActionButton
                    onClick={() => setSelectedDistrict(null)}
                    aria-label="এলাকার বিবরণ বন্ধ করুন"
                    className={buttonClass("quiet")}
                  >
                    <Icon name="close" size={20} />
                  </ActionButton>
                </div>
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  <Icon name="monitoring" size={18} className="text-emerald-deep" />
                  আজকের সামগ্রিক সারসংক্ষেপ
                </h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-card border border-border-sage bg-white p-4">
                    <p className="flex items-center gap-1.5 text-sm text-text-muted">
                      <Icon name="how_to_reg" size={18} className="text-emerald-deep" />
                      স্বতঃস্ফূর্ত চেক-ইন (Self-reported)
                    </p>
                    <p className="mt-1 text-lg font-bold text-emerald-deep">
                      {!selectedEntry || selectedEntry.selfReportedCount === 0
                        ? "আজ এখনো চেক-ইন আসেনি"
                        : selectedEntry.suppressed
                          ? "কিছু অংশগ্রহণ (সংখ্যা গোপন)"
                          : `${toBanglaDigits(selectedEntry.selfReportedCount)} জন`}
                    </p>
                    <Badge kind="pending">
                      <Icon name="edit_note" size={14} /> স্ব-প্রতিবেদিত
                    </Badge>
                  </div>
                  <div className="rounded-card border border-border-sage bg-white p-4">
                    <p className="flex items-center gap-1.5 text-sm text-text-muted">
                      <Icon name="mosque" size={18} className="text-emerald-deep" />
                      যাচাইকৃত মসজিদ উপস্থিতি (Verified)
                    </p>
                    <p className="mt-1 text-lg font-bold text-ink">শীঘ্রই আসছে</p>
                    <Badge kind="unverified">
                      <Icon name="schedule" size={14} /> আগামী ধাপ
                    </Badge>
                  </div>
                </div>
                <p className="text-sm leading-[1.8] text-text-muted">
                  {!selectedEntry || selectedEntry.selfReportedCount === 0
                    ? "প্রথমজন আপনিই হোন — পাড়ার বাকিরাও উৎসাহ পাবে, ইনশাআল্লাহ।"
                    : selectedEntry.suppressed
                      ? "কিছু অংশগ্রহণ হয়েছে, তবে সংখ্যা ছোট বলে গোপনীয়তার জন্য প্রকাশ করা হচ্ছে না।"
                      : "মাশাআল্লাহ! এটি স্ব-প্রতিবেদিত সংখ্যা — যাচাইকৃত মসজিদ হাজিরা নয়।"}
                </p>
                <div className="flex flex-wrap gap-2">
                  <PendingLink href="/mosques" className={buttonClass("secondary")}>
                    <Icon name="mosque" size={18} /> মসজিদগুলো দেখুন
                    <Icon name="arrow_forward" size={16} />
                  </PendingLink>
                  <ActionButton
                    onClick={() =>
                      document
                        .getElementById("checkin-form")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                    className={buttonClass("primary")}
                  >
                    <Icon name="my_location" size={18} /> এই এলাকা থেকে চেক-ইন করুন
                    <Icon name="arrow_forward" size={16} />
                  </ActionButton>
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* 2.1_check_in_modal as inline card: drill-down + self-reported confirm */}
      <form
        id="checkin-form"
        className="space-y-5 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-headline-md text-emerald-deep">
            <Icon name="location_on" size={24} className="text-emerald-deep" filled />
            আজকের ফজর চেক-ইন (স্ব-প্রতিবেদিত)
          </h2>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Icon name="verified_user" size={18} className="text-emerald-deep" filled />
            লগইন ছাড়াই নিরাপদে চেক-ইন করুন — কোনো ব্যক্তিগত নাম বা ফোন নম্বর সংরক্ষণ করা হবে না।
          </p>
        </div>

        {qrMosque ? (
          <StatusState
            variant="success"
            title={`${qrMosque.nameBn} — QR থেকে এসেছেন`}
            description={`জেলা ও উপজেলা আগে থেকে বসানো আছে। ${QR_NOT_VERIFIED_BN}`}
          />
        ) : null}

        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <Icon name="tune" size={18} className="text-emerald-deep" />
          এলাকা নির্বাচন
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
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
              উপজেলা কোড *
            </label>
            <input
              id="upazila"
              required
              className={inputClass}
              value={upazilaCode}
              maxLength={60}
              pattern="[A-Za-z0-9_-]{2,60}"
              placeholder="যেমন: mirpur"
              onChange={(event) => setUpazilaCode(event.target.value)}
            />
          </div>
        </div>

        <p className="flex items-start gap-2 rounded-card border border-border-sage bg-sage px-4 py-3 text-sm leading-[1.7] text-ink">
          <Icon name="info" size={18} className="mt-0.5 shrink-0 text-emerald-deep" />
          আমি নিশ্চিত করছি যে এটি স্ব-প্রতিবেদিত তথ্য। কোনো ব্যক্তিগত নাম, ফোন নম্বর বা লোকেশন হিস্ট্রি
          সংরক্ষণ করা হবে না।
        </p>

        {message ? (
          <>
            <StatusState
              variant="success"
              title="মাশাআল্লাহ! আপনার চেক-ইন সফলভাবে যুক্ত হয়েছে"
              description={`${message} ইবাদতে ইখলাস, অংশগ্রহণে উৎসাহ।`}
            />
            <PendingLink href="/my" className={buttonClass("gold", "w-full")}>
              <Icon name="monitoring" size={20} /> আমার অগ্রগতি দেখুন
              <Icon name="arrow_forward" size={18} />
            </PendingLink>
          </>
        ) : null}
        {error ? <StatusState variant="error" title="সমস্যা হয়েছে" description={error} /> : null}

        <TurnstileWidget
          siteKey={turnstileSiteKey}
          onToken={setTurnstileToken}
          resetSignal={turnstileReset}
        />

        <ActionButton
          type="submit"
          pending={submitting}
          disabled={!upazilaCode.trim() || (turnstileSiteKey !== null && !turnstileToken)}
          className={buttonClass("primary", "w-full text-base")}
        >
          <Icon name="check" size={20} filled />
          আমি ফজর আদায় করেছি
        </ActionButton>
      </form>

      {/* 2.5_historical_trends: 7-day chart + daily summary list */}
      <section aria-labelledby="trends-heading" className="space-y-4">
        <h2
          id="trends-heading"
          className="flex items-center gap-2 text-headline-md text-emerald-deep"
        >
          <Icon name="monitoring" size={24} className="text-emerald-deep" filled />
          গত ৭ দিনের অংশগ্রহণের প্রবণতা
        </h2>
        {trends.every((d) => d.selfReportedCount === 0) ? (
          <StatusState
            variant="empty"
            title="এখনো প্রবণতা দেখানোর মতো তথ্য নেই"
            description="চেক-ইন জমলেই এখানে দিনভিত্তিক সম্মিলিত চিত্র দেখা যাবে। কোনো কাল্পনিক সংখ্যা নয়।"
          />
        ) : (
          <Card className="space-y-5">
            <div
              className="flex h-36 items-end gap-2"
              role="img"
              aria-label="গত ৭ দিনের স্ব-প্রতিবেদিত চেক-ইনের স্তম্ভচিত্র"
            >
              {trends.map((day) => {
                const max = Math.max(1, ...trends.map((d) => d.selfReportedCount));
                return (
                  <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-xs font-semibold text-emerald-deep">
                      {day.suppressed ? "গোপন" : toBanglaDigits(day.selfReportedCount)}
                    </span>
                    <div
                      className="w-full rounded-t-md bg-emerald-deep"
                      style={{ height: `${Math.max(4, (day.selfReportedCount / max) * 96)}px` }}
                    />
                    <span className="text-center text-[11px] leading-tight text-text-muted">
                      {formatDateBn(day.date)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Icon name="list_alt" size={18} className="text-emerald-deep" />
                দৈনিক সারসংক্ষেপ তালিকা
              </h3>
              <ul className="divide-y divide-border-sage rounded-card border border-border-sage">
                {[...trends].reverse().map((day) => (
                  <li
                    key={day.date}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm"
                  >
                    <span className="flex items-center gap-1.5 font-semibold text-ink">
                      <Icon name="calendar_month" size={16} className="text-emerald-deep" />
                      {formatDateBn(day.date)}
                    </span>
                    <span className="text-text-muted">স্ব-প্রতিবেদিত চেক-ইন</span>
                    <span className="ml-auto flex items-center gap-2 font-semibold text-emerald-deep">
                      {day.suppressed ? (
                        <>
                          <Icon name="lock" size={16} /> গোপন (ছোট সংখ্যা)
                        </>
                      ) : (
                        `${toBanglaDigits(day.selfReportedCount)} জন`
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="flex items-start gap-2 text-sm leading-[1.8] text-text-muted">
              <Icon name="shield" size={18} className="mt-0.5 shrink-0" />
              স্ব-প্রতিবেদিত সম্মিলিত সংখ্যা — ছোট সংখ্যা গোপনীয়তার জন্য লুকানো থাকতে পারে। কোনো ব্যক্তিগত
              ইতিহাস সংরক্ষণ করা হয় না।
            </p>
          </Card>
        )}
      </section>

      {/* District participation list */}
      {!loading && totals.length > 0 ? (
        <section aria-labelledby="district-list-heading" className="space-y-4">
          <h2
            id="district-list-heading"
            className="flex items-center gap-2 text-headline-md text-emerald-deep"
          >
            <Icon name="list_alt" size={24} className="text-emerald-deep" />
            জেলাভিত্তিক অংশগ্রহণ তালিকা
          </h2>
          <ol className="divide-y divide-border-sage rounded-card border border-border-sage bg-white shadow-card">
            {totals.slice(0, 10).map((entry) => (
              <li key={entry.districtCode}>
                <ActionButton
                  onClick={() => {
                    setSelectedDistrict(entry.districtCode);
                    setDistrictCode(entry.districtCode);
                  }}
                  aria-label={`${districtNameBn(entry.districtCode)} জেলার বিবরণ`}
                  className="flex min-h-11 w-full items-center !justify-start gap-2 px-4 py-3 text-left hover:bg-sage sm:px-5"
                >
                  <Icon name="location_on" size={18} className="shrink-0 text-emerald-deep" />
                  <span className="font-semibold text-ink">
                    {districtNameBn(entry.districtCode)}
                  </span>
                  <span className="ml-auto flex items-center gap-2 text-sm text-text-muted">
                    {entry.suppressed ? (
                      <>
                        <Icon name="lock" size={16} /> কিছু অংশগ্রহণ (সংখ্যা গোপন)
                      </>
                    ) : (
                      <>
                        <Icon name="groups" size={16} />
                        {toBanglaDigits(entry.selfReportedCount)} জন · স্ব-প্রতিবেদিত
                      </>
                    )}
                    <Icon name="chevron_right" size={18} />
                  </span>
                </ActionButton>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
