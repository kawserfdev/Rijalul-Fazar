"use client";

import { useEffect, useState } from "react";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { StatusState } from "@/components/ui/StatusState";
import { DISTRICTS, districtNameBn } from "@/lib/districts";

type Mosque = {
  id: string;
  nameBn: string;
  districtCode: string;
  upazilaCode: string;
  areaLabelBn: string | null;
};

const inputClass =
  "min-h-11 w-full rounded-xl border border-emerald-100 bg-white px-4 py-2 focus:border-emerald-700 focus:outline-none";
const labelClass = "block text-sm font-semibold text-slate-950";

export function MosquesClient({
  initialMode,
  turnstileSiteKey = null,
}: {
  initialMode: "demo" | "supabase";
  turnstileSiteKey?: string | null;
}) {
  const [mosques, setMosques] = useState<Mosque[]>([]);
  const [mode, setMode] = useState<"demo" | "supabase" | null>(initialMode);
  const [loading, setLoading] = useState(true);
  const [nameBn, setNameBn] = useState("");
  const [districtCode, setDistrictCode] = useState("dhaka");
  const [upazilaCode, setUpazilaCode] = useState("");
  const [areaLabelBn, setAreaLabelBn] = useState("");
  const [organizerContact, setOrganizerContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/mosques", { cache: "no-store" })
      .then((response) => response.json())
      .then((body) => {
        if (!cancelled && body.ok) {
          setMode(body.mode);
          setMosques(body.mosques);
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
      const response = await fetch("/api/mosques", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameBn: nameBn.trim(),
          districtCode,
          upazilaCode: upazilaCode.trim().toLowerCase(),
          areaLabelBn: areaLabelBn.trim() ? areaLabelBn.trim() : null,
          organizerContact: organizerContact.trim(),
          turnstileToken,
        }),
      });
      const body = (await response.json()) as { ok: boolean; messageBn?: string };
      if (!response.ok || !body.ok) {
        setError(body.messageBn ?? "জমা দেওয়া যায়নি। আবার চেষ্টা করুন।");
        return;
      }
      setMessage(body.messageBn ?? "যাচাইয়ের জন্য জমা হয়েছে।");
      setNameBn("");
      setUpazilaCode("");
      setAreaLabelBn("");
      setOrganizerContact("");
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
        <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">যাচাইকৃত মসজিদ তালিকা</h1>
        <p className="leading-[1.7] text-slate-700">
          শুধু যাচাই সম্পন্ন মসজিদ এখানে দেখা যাবে। আপনার মসজিদে ক্যাম্পেইন চললে যাচাইয়ের জন্য জমা দিন —
          আয়োজকের যোগাযোগের তথ্য কখনো প্রকাশ্যে দেখানো হবে না।
        </p>
      </div>

      {mode === "demo" ? <DemoModeNote /> : null}

      <section aria-labelledby="mosque-list-heading" className="space-y-4">
        <h2 id="mosque-list-heading" className="text-lg font-bold text-slate-950 sm:text-xl">
          ক্যাম্পেইন চলমান মসজিদ
        </h2>
        {loading ? (
          <StatusState
            variant="loading"
            title="তালিকা লোড হচ্ছে"
            description="যাচাইকৃত মসজিদের তালিকা আনা হচ্ছে।"
          />
        ) : mosques.length === 0 ? (
          <StatusState
            variant="empty"
            title="এখনো কোনো যাচাইকৃত মসজিদ তালিকাভুক্ত হয়নি"
            description="যাচাই সম্পন্ন হলেই মসজিদ এখানে দেখা যাবে। কোনো বানানো তথ্য দেখানো হয় না।"
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {mosques.map((mosque) => (
              <li
                key={mosque.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <p className="font-bold text-slate-950">{mosque.nameBn}</p>
                <p className="mt-1 text-sm leading-[1.7] text-slate-600">
                  {[mosque.areaLabelBn, districtNameBn(mosque.districtCode)]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="mosque-submit-heading" className="space-y-4">
        <h2 id="mosque-submit-heading" className="text-lg font-bold text-slate-950 sm:text-xl">
          মসজিদ যাচাইয়ের জন্য জমা দিন
        </h2>
        <form
          className="space-y-4 rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div>
            <label htmlFor="mosque-name" className={labelClass}>
              মসজিদের নাম *
            </label>
            <input
              id="mosque-name"
              required
              className={inputClass}
              value={nameBn}
              maxLength={120}
              onChange={(event) => setNameBn(event.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mosque-district" className={labelClass}>
                জেলা
              </label>
              <select
                id="mosque-district"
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
              <label htmlFor="mosque-upazila" className={labelClass}>
                উপজেলা কোড *
              </label>
              <input
                id="mosque-upazila"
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
          <div>
            <label htmlFor="mosque-area" className={labelClass}>
              এলাকার নাম (ঐচ্ছিক)
            </label>
            <input
              id="mosque-area"
              className={inputClass}
              value={areaLabelBn}
              maxLength={120}
              onChange={(event) => setAreaLabelBn(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="organizer-contact" className={labelClass}>
              আয়োজকের যোগাযোগ (গোপন, শুধু যাচাইয়ের জন্য) *
            </label>
            <input
              id="organizer-contact"
              required
              className={inputClass}
              value={organizerContact}
              maxLength={120}
              onChange={(event) => setOrganizerContact(event.target.value)}
            />
          </div>

          {message ? (
            <StatusState variant="success" title="জমা হয়েছে" description={message} />
          ) : null}
          {error ? <StatusState variant="error" title="সমস্যা হয়েছে" description={error} /> : null}

          <TurnstileWidget
            siteKey={turnstileSiteKey}
            onToken={setTurnstileToken}
            resetSignal={turnstileReset}
          />

          <button
            type="submit"
            disabled={submitting || (turnstileSiteKey !== null && !turnstileToken)}
            className="min-h-11 w-full rounded-xl bg-emerald-800 px-5 py-2.5 font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "জমা হচ্ছে…" : "যাচাইয়ের জন্য জমা দিন"}
          </button>
        </form>
      </section>
    </div>
  );
}
