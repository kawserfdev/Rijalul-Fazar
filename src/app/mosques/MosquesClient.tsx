"use client";

import { useEffect, useMemo, useState } from "react";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";
import { StatusState } from "@/components/ui/StatusState";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";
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
  const [view, setView] = useState<"list" | "map">("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);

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

  const selected =
    visibleMosques.find((mosque) => mosque.id === selectedId) ?? visibleMosques[0] ?? null;

  return (
    <div className="flex flex-col gap-8">
      {/* 5._mosque_directory: title + subtitle */}
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-deep text-white">
          <Icon name="mosque" size={28} filled />
        </span>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-emerald-deep sm:text-3xl">
            মসজিদ তালিকা ও ডিরেক্টরি (Mosque Directory)
          </h1>
          <p className="leading-[1.7] text-text-muted">
            আপনার এলাকার যাচাইকৃত ও সক্রিয় মসজিদ এবং ফজর জামাতের সময়সূচি খুঁজে নিন — প্রিয়জনকে নিয়ে ভোরে
            হাঁটার পথটা যেন চেনা হয়। শুধু যাচাই সম্পন্ন মসজিদই এখানে দেখা যাবে; আয়োজকের যোগাযোগ কখনো
            প্রকাশ্যে নয়।
          </p>
        </div>
      </div>

      {mode === "demo" ? <DemoModeNote /> : null}

      <section aria-labelledby="mosque-list-heading" className="flex flex-col gap-4">
        <h2 id="mosque-list-heading" className="sr-only">
          ক্যাম্পেইন চলমান মসজিদ
        </h2>
        {/* Search / filter card (code.html: white card, search spans 2 of 4 cols) */}
        {mosques.length > 0 ? (
          <div className="flex flex-col gap-4 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="relative flex items-center md:col-span-2">
                <span className="pointer-events-none absolute left-3 flex text-text-muted">
                  <Icon name="search" size={20} />
                </span>
                <label htmlFor="mosque-search" className="sr-only">
                  নাম বা এলাকা দিয়ে খুঁজুন
                </label>
                <input
                  id="mosque-search"
                  className={`${inputClass} pl-10`}
                  value={search}
                  maxLength={80}
                  placeholder="মসজিদের নাম বা এলাকা দিয়ে খুঁজুন…"
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <div>
                <label htmlFor="mosque-filter-district" className="sr-only">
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
              {/* তালিকা / ম্যাপ segmented toggle (5.4) */}
              <div className="inline-flex items-center self-center justify-self-start rounded-xl border border-border-sage bg-sage p-1 md:justify-self-end">
                <ActionButton
                  onClick={() => setView("list")}
                  aria-label="তালিকা দেখুন"
                  className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${view === "list" ? "bg-emerald-deep text-white" : "text-emerald-deep"}`}
                >
                  <Icon name="format_list_bulleted" size={18} /> তালিকা
                </ActionButton>
                <ActionButton
                  onClick={() => setView("map")}
                  aria-label="ম্যাপ দেখুন"
                  className={`min-h-11 rounded-lg px-4 text-sm font-semibold ${view === "map" ? "bg-emerald-deep text-white" : "text-emerald-deep"}`}
                >
                  <Icon name="map" size={18} /> ম্যাপ
                </ActionButton>
              </div>
            </div>
            {/* Status pills — honest: only verified mosques are public */}
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                onClick={() => {
                  setSearch("");
                  setFilterDistrict("all");
                }}
                className="min-h-11 rounded-full bg-emerald-deep px-4 text-sm font-semibold text-white"
              >
                সব মসজিদ
              </ActionButton>
              <span className="inline-flex min-h-11 items-center gap-1 rounded-full border border-verified-border bg-verified-bg px-4 text-sm font-semibold text-emerald-deep">
                <Icon name="verified" size={18} filled /> যাচাইকৃত (Verified)
              </span>
              <span className="inline-flex min-h-11 items-center gap-1 rounded-full border border-pending-border bg-pending-bg px-4 text-sm font-semibold text-pending-ink">
                <Icon name="hourglass_top" size={18} /> মূল্যায়নাধীন (Pending)
              </span>
              <span className="inline-flex min-h-11 items-center gap-1 rounded-full border border-unverified-border bg-unverified-bg px-4 text-sm font-semibold text-unverified-ink">
                <Icon name="help" size={18} /> অযাচাইকৃত (Unverified)
              </span>
              <span className="inline-flex items-center gap-1 text-xs leading-[1.7] text-text-muted">
                <Icon name="info" size={16} />
                মূল্যায়নাধীন ও অযাচাইকৃত মসজিদ প্রকাশ্যে দেখানো হয় না।
              </span>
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
          <NoMosqueFound
            title="এখনো কোনো যাচাইকৃত মসজিদ তালিকাভুক্ত হয়নি"
            description="যাচাই সম্পন্ন হলেই মসজিদ এখানে দেখা যাবে। কোনো বানানো তথ্য দেখানো হয় না। আপনার এলাকার মসজিদটি যুক্ত করে সবার জন্য সহজ করুন।"
            onReset={null}
          />
        ) : visibleMosques.length === 0 ? (
          <NoMosqueFound
            title={
              search.trim()
                ? `‘${search.trim()}’ নামে কোনো মসজিদ খুঁজে পাওয়া যায়নি`
                : "এই খোঁজে কোনো মসজিদ পাওয়া যায়নি"
            }
            description="আপনার এলাকার মসজিদটি এখনো আমাদের ডিরেক্টরিতে যুক্ত হয়নি। মাত্র ১ মিনিটে নতুন মসজিদ হিসেবে যুক্ত করে সবার জন্য সহজ করুন — সুন্দর সমাজ গড়া শুরু হোক আপনার হাত ধরেই।"
            onReset={() => {
              setSearch("");
              setFilterDistrict("all");
            }}
          />
        ) : view === "map" ? (
          /* 5.4 interactive directory map — no coordinates on file, so an
             honest district panel with mosque pins, never a fake map. */
          <div className="flex flex-col gap-4">
            <div className="relative overflow-hidden rounded-card border border-border-sage bg-sage p-5 shadow-card sm:p-6">
              <span aria-hidden="true" className="absolute right-4 top-4 text-emerald-deep/20">
                <Icon name="nights_stay" size={72} filled />
              </span>
              <p className="relative flex items-center gap-2 font-bold text-emerald-deep">
                <Icon name="map" size={22} /> ডিরেক্টরি ম্যাপ
              </p>
              <p className="relative mt-1 flex items-start gap-1 text-sm leading-[1.7] text-text-muted">
                <Icon name="info" size={16} className="mt-1 shrink-0" />
                মসজিদগুলোর সঠিক ম্যাপ পিন এখনো আমাদের কাছে নেই, তাই বানানো মানচিত্র দেখানো হয় না। জেলা
                অনুযায়ী মসজিদ বেছে নিন।
              </p>
              <div className="relative mt-4 flex flex-wrap gap-2">
                {visibleMosques.map((mosque) => (
                  <ActionButton
                    key={mosque.id}
                    onClick={() => setSelectedId(mosque.id)}
                    className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
                      selected?.id === mosque.id
                        ? "border-emerald-deep bg-emerald-deep text-white"
                        : "border-border-sage bg-white text-emerald-deep"
                    }`}
                  >
                    <Icon name="mosque" size={18} filled /> {mosque.nameBn}
                    <Icon name="verified" size={16} filled />
                  </ActionButton>
                ))}
              </div>
            </div>
            {selected ? (
              <article className="rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6">
                <h3 className="flex flex-wrap items-center gap-2 text-lg font-bold text-ink">
                  {selected.nameBn} <Badge kind="verified" />
                </h3>
                <p className="mt-1 flex items-center gap-1 text-sm leading-[1.7] text-text-muted">
                  <Icon name="location_on" size={18} className="text-emerald-deep" filled />
                  {[selected.areaLabelBn, districtNameBn(selected.districtCode)]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {selected.slug ? (
                  <PendingLink
                    href={`/mosques/${selected.slug}`}
                    className="mt-3 inline-flex min-h-11 items-center gap-1 font-semibold text-emerald-deep underline"
                  >
                    বিস্তারিত দেখুন <Icon name="arrow_forward" size={18} />
                  </PendingLink>
                ) : null}
              </article>
            ) : null}
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleMosques.map((mosque) => (
              <li
                key={mosque.id}
                className="flex flex-col overflow-hidden rounded-card border border-border-sage bg-white shadow-card"
              >
                {/* Icon/pattern placeholder — never a fabricated mosque photo */}
                <div className="relative flex h-36 items-center justify-center bg-emerald-deep text-white">
                  <span aria-hidden="true" className="absolute left-4 top-3 text-white/30">
                    <Icon name="nights_stay" size={28} filled />
                  </span>
                  <Icon name="mosque" size={64} filled />
                  <span className="absolute right-3 top-3">
                    <Badge kind="verified" />
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-5">
                  <h3 className="text-lg font-bold text-ink">{mosque.nameBn}</h3>
                  <p className="flex items-center gap-1 text-sm leading-[1.7] text-text-muted">
                    <Icon
                      name="location_on"
                      size={18}
                      className="shrink-0 text-emerald-deep"
                      filled
                    />
                    {[mosque.areaLabelBn, districtNameBn(mosque.districtCode)]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  <p className="flex items-center gap-1 text-sm leading-[1.7] text-text-muted">
                    <Icon name="schedule" size={18} className="shrink-0 text-emerald-deep" />
                    ফজর জামাতের সময় বিস্তারিত পেজে দেখুন
                  </p>
                  {mosque.slug ? (
                    <PendingLink
                      href={`/mosques/${mosque.slug}`}
                      className="mt-auto inline-flex min-h-11 items-center gap-1 pt-2 font-semibold text-emerald-deep underline"
                    >
                      বিস্তারিত দেখুন <Icon name="arrow_forward" size={18} />
                    </PendingLink>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 5.2 add-a-mosque + 5.3 verification request (contact stays private) */}
      <section
        id="add-mosque"
        aria-labelledby="mosque-submit-heading"
        className="flex scroll-mt-24 flex-col gap-4"
      >
        <div className="flex items-start gap-4 rounded-card bg-emerald-deep p-5 text-white sm:p-6">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10">
            <Icon name="add_business" size={28} />
          </span>
          <div>
            <h2 id="mosque-submit-heading" className="text-lg font-bold sm:text-xl">
              নতুন মসজিদ যুক্ত করুন (Add a Mosque)
            </h2>
            <p className="mt-1 leading-[1.7]">
              আপনার এলাকার মসজিদ ডিরেক্টরিতে না থাকলে কমিটির তথ্যসহ আবেদন করুন। যাচাই শেষে তালিকায় উঠবে
              ইনশাআল্লাহ।
            </p>
          </div>
        </div>
        <form
          className="flex flex-col gap-4 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="mosque-name" className={labelClass}>
              মসজিদের নাম (বাংলা) *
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="mosque-district" className={labelClass}>
                জেলা (District) *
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
            <div className="flex flex-col gap-1">
              <label htmlFor="mosque-upazila" className={labelClass}>
                উপজেলা (Upazila) কোড *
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
          <div className="flex flex-col gap-1">
            <label htmlFor="mosque-area" className={labelClass}>
              এলাকার নাম / ঠিকানা (Area Label)
            </label>
            <input
              id="mosque-area"
              className={inputClass}
              value={areaLabelBn}
              maxLength={120}
              onChange={(event) => setAreaLabelBn(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="organizer-contact" className={labelClass}>
              আয়োজকের যোগাযোগের মাধ্যম (ফোন বা ইমেইল) *
            </label>
            <input
              id="organizer-contact"
              required
              className={inputClass}
              value={organizerContact}
              maxLength={120}
              onChange={(event) => setOrganizerContact(event.target.value)}
            />
            <p className="flex items-center gap-1 text-xs leading-[1.7] text-text-muted">
              <Icon name="lock" size={16} className="text-emerald-deep" />
              পাবলিক ওয়ালে কখনোই প্রকাশ করা হবে না — শুধু যাচাইয়ের জন্য।
            </p>
          </div>
          <p className="flex items-start gap-2 rounded-xl border border-border-sage bg-sage p-4 text-sm leading-[1.7] text-ink">
            <Icon name="info" size={20} className="mt-0.5 shrink-0 text-emerald-deep" />
            জমা দেওয়ার পর মসজিদটি মূল্যায়নাধীন থাকবে; সরেজমিন তথ্য ও কমিটির অনুমোদন মিললেই যাচাইকৃত
            ব্যাজসহ তালিকায় উঠবে।
          </p>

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
            <Icon name="add_location_alt" size={20} /> মসজিদ জমা দিন
            <Icon name="arrow_forward" size={18} />
          </ActionButton>
        </form>
        <div className="flex items-start gap-3 rounded-card border border-gold bg-cream p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-deep">
            <Icon name="verified_user" size={22} filled />
          </span>
          <div>
            <h3 className="font-bold text-emerald-deep">যাচাইকরণ নীতিমালা</h3>
            <p className="mt-1 leading-[1.7]">
              সরেজমিন তথ্য ও কমিটির অনুমোদন ছাড়া কোনো মসজিদকে “যাচাইকৃত (Verified)” ব্যাজ দেওয়া হয় না।
              সততাই আমাদের পুঁজি।
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/** 5.6 no-mosque-found state: gold-ringed icon medallion, centred card. */
function NoMosqueFound({
  title,
  description,
  onReset,
}: {
  title: string;
  description: string;
  onReset: (() => void) | null;
}) {
  return (
    <div className="flex flex-col items-center gap-5 rounded-card border border-border-sage bg-white p-6 text-center shadow-card sm:p-10">
      <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-gold bg-cream text-emerald-deep">
        <Icon name="mosque" size={56} filled />
        <span className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-emerald-deep text-white">
          <Icon name="search" size={18} />
        </span>
        <span className="absolute -left-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-gold text-ink">
          <Icon name="nights_stay" size={16} filled />
        </span>
      </div>
      <div className="flex max-w-lg flex-col gap-2">
        <h3 className="text-xl font-bold text-emerald-deep">{title}</h3>
        <p className="leading-[1.7] text-text-muted">{description}</p>
      </div>
      <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
        <PendingLink href="#add-mosque" className={buttonClass("gold")}>
          <Icon name="add_business" size={20} /> নতুন মসজিদ যুক্ত করুন
        </PendingLink>
        {onReset ? (
          <ActionButton onClick={onReset} className={buttonClass("secondary")}>
            <Icon name="restart_alt" size={20} /> ফিল্টার ও সার্চ রিসেট করুন
          </ActionButton>
        ) : null}
      </div>
    </div>
  );
}
