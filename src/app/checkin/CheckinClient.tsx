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
import { DISTRICTS, districtNameBn } from "@/lib/districts";
import { QR_NOT_VERIFIED_BN } from "@/lib/phase3";
import type { QrMosque } from "@/lib/phase3.server";

type TrendDay = { date: string; selfReportedCount: number; suppressed: boolean };
type DistrictTotal = {
  districtCode: string;
  selfReportedCount: number;
  suppressed: boolean;
};

const inputClass =
  "min-h-11 w-full rounded-xl border border-emerald-100 bg-white px-4 py-2 focus:border-emerald-700 focus:outline-none";
const labelClass = "block text-sm font-semibold text-slate-950";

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
        setTotals(body.totals);
        setTrends(body.trends ?? []);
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
          setTotals(body.totals);
          setTrends(body.trends ?? []);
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

  const maxTotal = Math.max(1, ...totals.map((entry) => entry.selfReportedCount));
  const totalByCode = new Map(totals.map((entry) => [entry.districtCode, entry]));

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Badge kind="gold">লাইভ ফজর ম্যাপ</Badge>
        <h1 className="text-3xl font-bold leading-snug text-emerald-deep sm:text-4xl">
          আজকের ফজর চেক-ইন
        </h1>
        <p className="max-w-2xl leading-[1.8] text-text-muted">
          সারাদেশের পাড়া-মহল্লায় কে কে ভোরে জেগেছে, তারই একটা সৎ ছবি। এটি স্ব-প্রতিবেদিত অংশগ্রহণ —
          যাচাইকৃত মসজিদ হাজিরা নয়। ব্যক্তিগত র‍্যাংকিং নেই, শুধু জেলাভিত্তিক সম্মিলিত সংখ্যা। ছোট সংখ্যা
          গোপনীয়তার জন্য লুকানো থাকে।
        </p>
      </div>

      {mode === "demo" ? <DemoModeNote /> : null}

      {qrMosque ? (
        <StatusState
          variant="success"
          title={`${qrMosque.nameBn} — QR থেকে এসেছেন`}
          description={`জেলা ও উপজেলা আগে থেকে বসানো আছে। ${QR_NOT_VERIFIED_BN}`}
        />
      ) : null}

      <form
        className="space-y-4 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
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

        {message ? (
          <>
            <StatusState variant="success" title="চেক-ইন সম্পন্ন" description={message} />
            <PendingLink
              href="/my"
              className="min-h-11 w-full rounded-xl border border-emerald-200 bg-white px-5 py-2.5 font-semibold text-emerald-900 no-underline hover:bg-emerald-50"
            >
              আমার অগ্রগতি দেখুন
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
          className={buttonClass("primary", "w-full")}
        >
          আমি ফজরে জেগেছি
        </ActionButton>
      </form>

      <section aria-labelledby="district-totals-heading" className="space-y-4">
        <h2 id="district-totals-heading" className="text-lg font-bold text-slate-950 sm:text-xl">
          আজ জেলাভিত্তিক অংশগ্রহণ
        </h2>
        {loading ? (
          <StatusState
            variant="loading"
            title="তথ্য লোড হচ্ছে"
            description="আজকের জেলাভিত্তিক সংখ্যা আনা হচ্ছে।"
          />
        ) : totals.length === 0 ? (
          <StatusState
            variant="empty"
            title="আজ এখনো কোনো চেক-ইন নেই"
            description="প্রথম চেক-ইনটি আপনিই করুন। কোনো কাল্পনিক সংখ্যা দেখানো হয় না।"
          />
        ) : (
          <>
            <ol className="space-y-2">
              {totals.slice(0, 10).map((entry) => (
                <li
                  key={entry.districtCode}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
                >
                  <span className="font-semibold text-slate-900">
                    {districtNameBn(entry.districtCode)}
                  </span>
                  <span className="text-sm text-slate-700">
                    {entry.suppressed
                      ? "কিছু অংশগ্রহণ (সংখ্যা গোপন)"
                      : `${toBanglaDigits(entry.selfReportedCount)} জন`}
                  </span>
                </li>
              ))}
            </ol>
            <div
              className="grid grid-cols-4 gap-1.5 sm:grid-cols-8"
              aria-label="৬৪ জেলার অংশগ্রহণের চিত্র (ভৌগোলিক মানচিত্র নয়)"
            >
              {DISTRICTS.map((district) => {
                const entry = totalByCode.get(district.code);
                const count = entry?.selfReportedCount ?? 0;
                const intensity = count === 0 ? 0 : Math.max(0.25, count / maxTotal);
                return (
                  <ActionButton
                    key={district.code}
                    aria-label={`${district.nameBn} জেলার বিবরণ`}
                    onClick={() => {
                      setSelectedDistrict(district.code);
                      setDistrictCode(district.code);
                    }}
                    className={`flex min-h-11 items-center justify-center rounded-lg px-1 text-center text-[11px] leading-tight font-medium ${selectedDistrict === district.code ? "ring-2 ring-gold" : ""}`}
                  >
                    <span
                      className="flex min-h-11 w-full items-center justify-center rounded-lg px-1"
                      style={{
                        backgroundColor: count === 0 ? "#f0f7f2" : `rgba(11, 83, 44, ${intensity})`,
                        color: count === 0 ? "#5a6b60" : "#ffffff",
                      }}
                    >
                      {district.nameBn}
                    </span>
                  </ActionButton>
                );
              })}
            </div>
            <p className="text-xs leading-[1.7] text-slate-500">
              উপরের চিত্রটি জেলার তালিকার প্রতীকী রূপ, ভৌগোলিক মানচিত্র নয়। জেলায় চাপ দিলে বিবরণ দেখা
              যাবে।
            </p>
            {selectedDistrict ? (
              <Card tone="cream" className="space-y-2">
                <h3 className="font-bold text-emerald-deep">
                  {districtNameBn(selectedDistrict)} জেলা — আজকের চিত্র
                </h3>
                <p className="text-sm leading-[1.8] text-text-muted">
                  {(() => {
                    const e = totalByCode.get(selectedDistrict);
                    return !e || e.selfReportedCount === 0
                      ? "আজ এখনো এখান থেকে চেক-ইন আসেনি। প্রথমজন আপনিই হোন — পাড়ার বাকিরাও উৎসাহ পাবে, ইনশাআল্লাহ।"
                      : e.suppressed
                        ? "কিছু অংশগ্রহণ হয়েছে, তবে সংখ্যা ছোট বলে গোপনীয়তার জন্য প্রকাশ করা হচ্ছে না।"
                        : `আজ স্ব-প্রতিবেদিত চেক-ইন: ${toBanglaDigits(e.selfReportedCount)} জন। মাশাআল্লাহ!`;
                  })()}
                </p>
                <p className="text-sm text-text-muted">
                  এটি স্ব-প্রতিবেদিত সংখ্যা — যাচাইকৃত মসজিদ হাজিরা নয়।
                </p>
              </Card>
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby="trends-heading" className="space-y-4">
        <h2 id="trends-heading" className="text-lg font-bold text-emerald-deep sm:text-xl">
          গত ৭ দিনের অংশগ্রহণের প্রবণতা
        </h2>
        {trends.every((d) => d.selfReportedCount === 0) ? (
          <StatusState
            variant="empty"
            title="এখনো প্রবণতা দেখানোর মতো তথ্য নেই"
            description="চেক-ইন জমলেই এখানে দিনভিত্তিক সম্মিলিত চিত্র দেখা যাবে। কোনো কাল্পনিক সংখ্যা নয়।"
          />
        ) : (
          <Card className="space-y-3">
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
                      className="w-full rounded-t-lg bg-emerald-deep"
                      style={{ height: `${Math.max(4, (day.selfReportedCount / max) * 96)}px` }}
                    />
                    <span className="text-center text-[11px] leading-tight text-text-muted">
                      {formatDateBn(day.date)}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-sm leading-[1.8] text-text-muted">
              স্ব-প্রতিবেদিত সম্মিলিত সংখ্যা — ছোট সংখ্যা গোপনীয়তার জন্য লুকানো থাকতে পারে।
            </p>
          </Card>
        )}
      </section>
    </div>
  );
}
