"use client";

import { useEffect, useMemo, useState } from "react";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { StatusState } from "@/components/ui/StatusState";
import { Badge, buttonClass } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";
import { toBanglaDigits } from "@/lib/date";
import { formatDateBn, formatSerial } from "@/lib/date";
import { DISTRICTS, districtNameBn } from "@/lib/districts";
import { REPORT_REASONS, filterWallEntries, pledgeDay, type WallEntry } from "@/lib/wall";

const GROUPS = [
  { value: "all", icon: "groups", label: "সবাই" },
  { value: "teen", icon: "school", label: "কিশোর" },
  { value: "youth", icon: "directions_walk", label: "তরুণ" },
  { value: "adult", icon: "person", label: "প্রাপ্তবয়স্ক" },
  { value: "guardian", icon: "family_restroom", label: "অভিভাবক" },
];
const inputClass =
  "min-h-11 w-full rounded-md border border-border-sage bg-white px-4 py-2 focus:border-emerald-hover focus:outline-none";

export function WallClient({ initialMode }: { initialMode: "demo" | "supabase" }) {
  const [entries, setEntries] = useState<WallEntry[]>([]);
  const [mode, setMode] = useState<"demo" | "supabase">(initialMode);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("all");
  const [district, setDistrict] = useState("all");
  const [group, setGroup] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [reportSerial, setReportSerial] = useState<number | null>(null);
  const [reason, setReason] = useState<string>("wrong_info");
  const [note, setNote] = useState("");
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  const [sharedSerial, setSharedSerial] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pledge-wall", { cache: "no-store" })
      .then((r) => r.json())
      .then((body) => {
        if (!cancelled && body.ok) {
          setMode(body.mode);
          setEntries(body.entries);
        } else if (!cancelled) setError("তথ্য লোড করা যায়নি।");
      })
      .catch(() => !cancelled && setError("তথ্য লোড করা যায়নি।"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(
    () => filterWallEntries(entries, { district, group, status }),
    [entries, district, group, status]
  );

  async function share(entry: WallEntry) {
    const text = `মাশাআল্লাহ! একজন ${entry.label} ফজরের ৪০ দিনের অঙ্গীকারে এগিয়ে চলেছেন। আপনিও প্রিয়জনকে নিয়ে শুরু করুন — রিজালুল ফজর`;
    try {
      if (navigator.share) await navigator.share({ text, url: window.location.href });
      else await navigator.clipboard.writeText(`${text} ${window.location.href}`);
      setSharedSerial(entry.serialNumber);
    } catch {
      /* user cancelled */
    }
  }

  async function submitReport() {
    if (reportSerial === null) return;
    try {
      const response = await fetch("/api/pledge-wall/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serialNumber: reportSerial, reason, note: note.trim() || null }),
      });
      const body = await response.json();
      setReportMsg(
        response.ok && body.ok
          ? "ধন্যবাদ, জানানোটা পৌঁছেছে। আমরা দেখে নেব ইনশাআল্লাহ।"
          : (body.messageBn ?? "জানানো যায়নি, আবার চেষ্টা করুন।")
      );
      if (response.ok) {
        setReportSerial(null);
        setNote("");
      }
    } catch {
      setReportMsg("নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    }
  }

  const chip = (value: string, label: string, icon: string) => (
    <ActionButton
      key={value}
      onClick={() => setStatus(value)}
      aria-pressed={status === value}
      className={`min-h-11 rounded-full border px-4 py-1.5 text-sm font-semibold ${
        status === value
          ? "border-emerald-deep bg-emerald-deep text-white"
          : "border-border-sage bg-white text-emerald-deep hover:bg-sage"
      }`}
    >
      <Icon name={icon} size={18} filled={status === value} />
      {label}
    </ActionButton>
  );

  return (
    <div className="space-y-8">
      {/* 4._community_pledge_wall: title + subtitle */}
      <div className="space-y-2">
        <h1 className="flex items-center gap-3 text-headline-lg-mobile text-emerald-deep sm:text-display-lg-mobile">
          <Icon name="diversity_3" size={36} className="text-emerald-deep" filled />
          কমিউনিটি অঙ্গীকারের দেয়াল
        </h1>
        <p className="max-w-3xl leading-[1.8] text-text-muted">
          ব্যক্তিগত তথ্য গোপন রেখে পারস্পরিক অনুপ্রেরণায় ফজরের অঙ্গীকারের উদাহরণ। যাঁরা নিজে থেকে প্রকাশ্যে
          দেখাতে সম্মতি দিয়েছেন, শুধু তাঁরাই এখানে — নাম-পরিচয় ছাড়াই, নিরাপদ লেবেলে। শিশুদের অঙ্গীকার কখনো
          এই দেয়ালে আসে না। এটি কোনো র‍্যাংকিং নয়; প্রিয়জনের জন্য দোয়া আর উৎসাহের জায়গা।
        </p>
      </div>

      {mode === "demo" ? <DemoModeNote /> : null}
      {reportMsg ? (
        <StatusState variant="success" title="জানানো হয়েছে" description={reportMsg} />
      ) : null}

      {/* Status chips + filter (design order: সব / সম্পন্ন / চলমান / ফিল্টার) */}
      <div className="flex flex-wrap items-center gap-2">
        {chip("all", "সব অঙ্গীকার", "grid_view")}
        {chip("completed", "৪০ দিন সম্পন্ন", "workspace_premium")}
        {chip("ongoing", "চলমান", "directions_walk")}
        <ActionButton
          onClick={() => setFilterOpen((v) => !v)}
          aria-expanded={filterOpen}
          className="min-h-11 rounded-full border border-emerald-deep bg-white px-4 py-1.5 text-sm font-semibold text-emerald-deep hover:bg-sage"
        >
          <Icon name="tune" size={18} />
          ফিল্টার করুন
          <Icon name={filterOpen ? "expand_less" : "expand_more"} size={18} />
        </ActionButton>
        {!loading && !error ? (
          <span className="ml-auto flex items-center gap-1.5 text-sm text-text-muted">
            <Icon name="groups" size={18} />
            {toBanglaDigits(visible.length)}টি অঙ্গীকার দেখানো হচ্ছে
          </span>
        ) : null}
      </div>

      {/* 4.1_wall_filter_sheet */}
      {filterOpen ? (
        <section
          aria-label="অঙ্গীকার খুঁজুন ও ফিল্টার করুন"
          className="space-y-5 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-title-sm text-emerald-deep">
              <Icon name="tune" size={22} className="text-emerald-deep" />
              অঙ্গীকার খুঁজুন ও ফিল্টার করুন
            </h2>
            <div className="flex gap-2">
              <ActionButton
                onClick={() => {
                  setDistrict("all");
                  setGroup("all");
                  setStatus("all");
                }}
                className={buttonClass("quiet")}
              >
                <Icon name="restart_alt" size={18} /> রিসেট করুন
              </ActionButton>
              <ActionButton
                onClick={() => setFilterOpen(false)}
                aria-label="ফিল্টার বন্ধ করুন"
                className={buttonClass("quiet")}
              >
                <Icon name="close" size={20} />
              </ActionButton>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Icon name="location_on" size={18} className="text-emerald-deep" />
              অবস্থান
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="wall-district" className="block text-sm font-semibold">
                  জেলা
                </label>
                <select
                  id="wall-district"
                  className={inputClass}
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                >
                  <option value="all">সব জেলা</option>
                  {DISTRICTS.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.nameBn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wall-group" className="block text-sm font-semibold">
                  অংশগ্রহণকারীর ধরন
                </label>
                <select
                  id="wall-group"
                  className={inputClass}
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                >
                  {GROUPS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Icon name="groups" size={18} className="text-emerald-deep" />
              কারা
            </h3>
            <div className="flex flex-wrap gap-2" role="group" aria-label="অংশগ্রহণকারীর ধরন">
              {GROUPS.map((g) => (
                <ActionButton
                  key={g.value}
                  onClick={() => setGroup(g.value)}
                  aria-pressed={group === g.value}
                  className={`min-h-11 rounded-full border px-4 py-1.5 text-sm font-semibold ${
                    group === g.value
                      ? "border-emerald-deep bg-emerald-deep text-white"
                      : "border-border-sage bg-sage text-emerald-deep hover:bg-cream"
                  }`}
                >
                  <Icon name={g.icon} size={18} filled={group === g.value} />
                  {g.label}
                </ActionButton>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Icon name="monitoring" size={18} className="text-emerald-deep" />
              অগ্রগতি
            </h3>
            <div className="flex flex-wrap gap-2" role="group" aria-label="অগ্রগতি">
              {chip("all", "সব মাইলস্টোন", "flag")}
              {chip("ongoing", "চলমান", "directions_walk")}
              {chip("completed", "৪০ দিন সম্পন্ন", "workspace_premium")}
            </div>
          </div>
        </section>
      ) : null}

      {loading ? (
        <StatusState
          variant="loading"
          title="দেয়াল লোড হচ্ছে"
          description="প্রকাশ্য অঙ্গীকারগুলো আনা হচ্ছে।"
        />
      ) : error ? (
        <StatusState variant="error" title="লোড করা যায়নি" description={error} />
      ) : entries.length === 0 ? (
        <StatusState
          variant="empty"
          title="এখনো কোনো প্রকাশ্য অঙ্গীকার নেই"
          description="দেয়ালটা এখনো ফাঁকা — প্রথম অঙ্গীকারটা আপনারই হতে পারে। প্রিয়জনকে সঙ্গে নিয়ে শুরু করুন, পরকালের পথে একসাথে হাঁটা যাক। কোনো বানানো তথ্য দেখানো হয় না।"
        />
      ) : visible.length === 0 ? (
        <StatusState
          variant="empty"
          title="এই ফিল্টারে কেউ নেই"
          description="ফিল্টার বদলে দেখুন — হয়তো আপনার জেলার কেউ অপেক্ষা করছেন আপনার উৎসাহের।"
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((entry) => {
            const day = pledgeDay(entry.startDate);
            return (
              <li
                key={entry.serialNumber}
                className={`flex flex-col rounded-card border bg-white p-5 shadow-card sm:p-6 ${
                  day === 40 ? "border-2 border-gold" : "border-border-sage"
                }`}
              >
                {/* 4.2 share-view card structure */}
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sage">
                    <Icon
                      name={day === 40 ? "workspace_premium" : "mosque"}
                      size={24}
                      className="text-emerald-deep"
                      filled
                    />
                  </span>
                  {day !== null ? (
                    <Badge kind={day === 40 ? "gold" : "verified"}>
                      <Icon
                        name={day === 40 ? "check_circle" : "directions_walk"}
                        size={14}
                        filled
                      />
                      {day === 40 ? "৪০ দিন সম্পন্ন" : `${toBanglaDigits(day)}তম দিন চলছে`}
                    </Badge>
                  ) : null}
                </div>
                <h2 className="mt-3 text-title-sm text-ink">{entry.label}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
                  <span className="flex items-center gap-1">
                    <Icon name="location_on" size={16} className="text-emerald-deep" />
                    {districtNameBn(entry.districtCode)}
                  </span>
                  {entry.startDate ? (
                    <span className="flex items-center gap-1">
                      <Icon name="calendar_month" size={16} className="text-emerald-deep" />
                      শুরু {formatDateBn(entry.startDate)}
                    </span>
                  ) : null}
                </p>
                {day !== null ? (
                  <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-sage"
                    role="img"
                    aria-label={`অগ্রগতি ${toBanglaDigits(day)} / ${toBanglaDigits(40)} দিন`}
                  >
                    <div
                      className={`h-full rounded-full ${day === 40 ? "bg-gold" : "bg-emerald-deep"}`}
                      style={{ width: `${Math.min(100, (day / 40) * 100)}%` }}
                    />
                  </div>
                ) : null}
                <p className="mt-3 flex items-start gap-2 leading-[1.7]">
                  <Icon name="format_quote" size={18} className="mt-1 shrink-0 text-gold" filled />
                  <span>
                    {day === 40
                      ? "আলহামদুলিল্লাহ, ৪০ দিনের ফজর অঙ্গীকার সম্পন্ন। আল্লাহ কবুল করুন।"
                      : "ভোরের আলোয় মসজিদের পথে — দোয়ায় রাখুন, আপনিও যোগ দিন।"}
                  </span>
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-text-muted">
                  <Icon name="mosque" size={14} />
                  ইবাদতে ইখলাস, অংশগ্রহণে উৎসাহ
                  <span className="ml-auto font-mono text-mono-id">
                    {formatSerial(entry.serialNumber)}
                  </span>
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-sage pt-3">
                  <ActionButton
                    onClick={() => void share(entry)}
                    className="min-h-11 rounded-full border border-gold bg-cream px-4 py-1.5 text-sm font-semibold text-ink hover:bg-sage"
                  >
                    <Icon name="favorite" size={18} className="text-gold" filled />
                    {sharedSerial === entry.serialNumber
                      ? "শেয়ার হয়েছে, জাযাকাল্লাহ"
                      : "মাশাআল্লাহ, শেয়ার করুন"}
                  </ActionButton>
                  <ActionButton
                    onClick={() => setReportSerial(entry.serialNumber)}
                    className="min-h-11 rounded-full px-3 py-1.5 text-sm font-semibold text-text-muted hover:bg-sage"
                  >
                    <Icon name="flag" size={16} />
                    জানান
                  </ActionButton>
                </div>
                {reportSerial === entry.serialNumber ? (
                  <form
                    className="mt-3 space-y-3 rounded-card border border-border-sage bg-cream p-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submitReport();
                    }}
                  >
                    <p className="flex items-center gap-1.5 text-sm font-semibold">
                      <Icon name="flag" size={18} className="text-emerald-deep" />
                      কিছু ঠিক মনে না হলে জানান — আমরা দেখে নেব।
                    </p>
                    <label
                      htmlFor={`report-reason-${entry.serialNumber}`}
                      className="block text-sm font-semibold"
                    >
                      কারণ
                    </label>
                    <select
                      id={`report-reason-${entry.serialNumber}`}
                      className={inputClass}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    >
                      {REPORT_REASONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <label
                      htmlFor={`report-note-${entry.serialNumber}`}
                      className="block text-sm font-semibold"
                    >
                      বিস্তারিত (ঐচ্ছিক)
                    </label>
                    <textarea
                      id={`report-note-${entry.serialNumber}`}
                      className={inputClass}
                      maxLength={500}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <ActionButton type="submit" className={buttonClass("primary")}>
                        <Icon name="send" size={18} /> পাঠান
                      </ActionButton>
                      <ActionButton
                        onClick={() => setReportSerial(null)}
                        className={buttonClass("secondary")}
                      >
                        <Icon name="close" size={18} /> বাতিল
                      </ActionButton>
                    </div>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {/* Privacy & curation card */}
      <div className="rounded-card border border-gold bg-cream p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-title-sm text-emerald-deep">
          <Icon name="lock" size={22} className="text-emerald-deep" filled />
          নিরাপত্তা ও নৈতিক নীতিমালা
        </h2>
        <p className="mt-1 leading-[1.8]">
          এই দেয়ালে কারো আসল নাম, ছবি, ফোন নম্বর বা শিশুদের কোনো তথ্য প্রদর্শিত হয় না। এটি কোনো
          প্রতিযোগিতা বা লিডারবোর্ড নয় — পরকালের জন্য একে অপরকে টেনে তোলার চেষ্টা মাত্র।
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6">
        <p className="flex items-center gap-2 leading-[1.7]">
          <Icon name="event_available" size={22} className="text-emerald-deep" filled />
          নিজের অঙ্গীকার যোগ করুন — প্রকাশ্যে দেখানো সম্পূর্ণ ঐচ্ছিক।
        </p>
        <PendingLink href="/pledge" className={buttonClass("primary")}>
          ৪০ দিনের অঙ্গীকার করুন <Icon name="arrow_forward" size={18} />
        </PendingLink>
      </div>
    </div>
  );
}
