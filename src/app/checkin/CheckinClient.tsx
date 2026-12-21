"use client";

import { useCallback, useEffect, useState } from "react";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { StatusState } from "@/components/ui/StatusState";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { getOrCreateClientToken } from "@/lib/client-token";
import { recordDeviceCheckin } from "@/lib/device-dashboard";
import { toBanglaDigits } from "@/lib/date";
import { DISTRICTS, districtNameBn } from "@/lib/districts";
import { QR_NOT_VERIFIED_BN } from "@/lib/phase3";
import type { QrMosque } from "@/lib/phase3.server";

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
      };
      if (body.ok) {
        setMode(body.mode);
        setTotals(body.totals);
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
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">আজকের ফজর চেক-ইন</h1>
        <p className="leading-[1.7] text-slate-700">
          এটি স্ব-প্রতিবেদিত অংশগ্রহণ — যাচাইকৃত মসজিদ হাজিরা নয়। ব্যক্তিগত র‍্যাংকিং নেই, শুধু জেলাভিত্তিক
          সম্মিলিত সংখ্যা। ছোট সংখ্যা গোপনীয়তার জন্য লুকানো থাকতে পারে।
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
        className="space-y-4 rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs sm:p-6"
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
          className="min-h-11 w-full rounded-xl bg-emerald-800 px-5 py-2.5 font-semibold text-white hover:bg-emerald-900"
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
                  <div
                    key={district.code}
                    title={`${district.nameBn}: ${entry?.suppressed ? "সংখ্যা গোপন" : toBanglaDigits(count)}`}
                    className="flex min-h-11 items-center justify-center rounded-lg px-1 text-center text-[11px] leading-tight font-medium"
                    style={{
                      backgroundColor: count === 0 ? "#f1f5f9" : `rgba(4, 120, 87, ${intensity})`,
                      color: count === 0 ? "#64748b" : "#ffffff",
                    }}
                  >
                    {district.nameBn}
                  </div>
                );
              })}
            </div>
            <p className="text-xs leading-[1.7] text-slate-500">
              উপরের চিত্রটি জেলার তালিকার প্রতীকী রূপ, ভৌগোলিক মানচিত্র নয়।
            </p>
          </>
        )}
      </section>
    </div>
  );
}
