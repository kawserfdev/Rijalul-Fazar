"use client";

import { useEffect, useMemo, useState } from "react";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { StatusState } from "@/components/ui/StatusState";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass } from "@/components/ui/design";
import { DISTRICTS, districtNameBn } from "@/lib/districts";

type Mosque = {
  id: string;
  slug?: string;
  nameBn: string;
  districtCode: string;
  upazilaCode: string;
  areaLabelBn: string | null;
};

const inputClass =
  "min-h-11 w-full rounded-xl border border-border-sage bg-white px-4 py-2 focus:border-emerald-hover focus:outline-none";
const labelClass = "block text-sm font-semibold text-ink";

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
  const [search, setSearch] = useState("");
  const [filterDistrict, setFilterDistrict] = useState("all");

  const visibleMosques = useMemo(() => {
    const query = search.trim().toLowerCase();
    return mosques.filter((mosque) => {
      if (filterDistrict !== "all" && mosque.districtCode !== filterDistrict) return false;
      if (!query) return true;
      const haystack = [
        mosque.nameBn,
        mosque.areaLabelBn ?? "",
        districtNameBn(mosque.districtCode),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [mosques, search, filterDistrict]);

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
        <h1 className="text-2xl font-bold text-emerald-deep sm:text-3xl">
          মসজিদ তালিকা ও ডিরেক্টরি
        </h1>
        <p className="leading-[1.7] text-text-muted">
          আপনার এলাকার যাচাইকৃত ও সক্রিয় মসজিদ খুঁজে নিন — প্রিয়জনকে নিয়ে ভোরে হাঁটার পথটা যেন চেনা হয়। শুধু
          যাচাই সম্পন্ন মসজিদই এখানে দেখা যাবে; আয়োজকের যোগাযোগ কখনো প্রকাশ্যে নয়।
        </p>
      </div>

      {mode === "demo" ? <DemoModeNote /> : null}

      <section aria-labelledby="mosque-list-heading" className="space-y-4">
        <h2 id="mosque-list-heading" className="text-lg font-bold text-emerald-deep sm:text-xl">
          ক্যাম্পেইন চলমান মসজিদ
        </h2>
        {mosques.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="mosque-search" className={labelClass}>
                নাম বা এলাকা দিয়ে খুঁজুন
              </label>
              <input
                id="mosque-search"
                className={inputClass}
                value={search}
                maxLength={80}
                placeholder="যেমন: তাজমহল রোড"
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="mosque-filter-district" className={labelClass}>
                জেলা অনুযায়ী
              </label>
              <select
                id="mosque-filter-district"
                className={inputClass}
                value={filterDistrict}
                onChange={(event) => setFilterDistrict(event.target.value)}
              >
                <option value="all">সব জেলা</option>
                {DISTRICTS.map((district) => (
                  <option key={district.code} value={district.code}>
                    {district.nameBn}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}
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
        ) : visibleMosques.length === 0 ? (
          <div className="space-y-3">
            <StatusState
              variant="empty"
              title="এই খোঁজে কোনো মসজিদ পাওয়া যায়নি"
              description="হয়তো আপনার পাড়ার মসজিদটা এখনো তালিকায় ওঠেনি। খোঁজ বদলে দেখুন, অথবা নিজেই নিচের ফর্মে মসজিদটির তথ্য জমা দিন — সুন্দর সমাজ গড়া শুরু হোক আপনার হাত ধরেই।"
            />
            <ActionButton
              onClick={() => {
                setSearch("");
                setFilterDistrict("all");
              }}
              className={buttonClass("secondary")}
            >
              খোঁজ মুছে সব দেখুন
            </ActionButton>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {visibleMosques.map((mosque) => (
              <li
                key={mosque.id}
                className="rounded-card border border-border-sage bg-white p-5 shadow-card"
              >
                <p className="flex flex-wrap items-center gap-2 text-lg font-bold text-ink">
                  {mosque.nameBn}
                  <Badge kind="verified" />
                </p>
                <p className="mt-1 text-sm leading-[1.7] text-text-muted">
                  {[mosque.areaLabelBn, districtNameBn(mosque.districtCode)]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {mosque.slug ? (
                  <PendingLink
                    href={`/mosques/${mosque.slug}`}
                    className="mt-3 inline-flex min-h-11 items-center font-semibold text-emerald-deep underline"
                  >
                    বিস্তারিত দেখুন →
                  </PendingLink>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="mosque-submit-heading" className="space-y-4">
        <div className="rounded-card bg-emerald-deep p-5 text-white sm:p-6">
          <h2 id="mosque-submit-heading" className="text-lg font-bold sm:text-xl">
            নতুন মসজিদ যুক্ত করুন
          </h2>
          <p className="mt-1 leading-[1.7]">
            আপনার এলাকার মসজিদ তালিকায় না থাকলে তথ্য জমা দিন। যাচাই শেষে তালিকায় উঠবে ইনশাআল্লাহ।
          </p>
        </div>
        <form
          className="space-y-4 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6"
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

          <ActionButton
            type="submit"
            pending={submitting}
            disabled={turnstileSiteKey !== null && !turnstileToken}
            className={buttonClass("gold", "w-full")}
          >
            যাচাইয়ের জন্য জমা দিন
          </ActionButton>
        </form>
        <div className="rounded-card border border-gold bg-cream p-5">
          <h3 className="font-bold text-emerald-deep">যাচাইকরণ নীতিমালা</h3>
          <p className="mt-1 leading-[1.7]">
            সরেজমিন তথ্য ও কমিটির অনুমোদন ছাড়া কোনো মসজিদকে যাচাইকৃত ব্যাজ দেওয়া হয় না। সততাই আমাদের
            পুঁজি।
          </p>
        </div>
      </section>
    </div>
  );
}
