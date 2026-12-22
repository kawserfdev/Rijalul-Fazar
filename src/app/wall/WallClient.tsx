"use client";

import { useEffect, useMemo, useState } from "react";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { StatusState } from "@/components/ui/StatusState";
import { Badge, buttonClass } from "@/components/ui/design";
import { formatDateBn, formatSerial } from "@/lib/date";
import { DISTRICTS, districtNameBn } from "@/lib/districts";
import { REPORT_REASONS, filterWallEntries, pledgeDay, type WallEntry } from "@/lib/wall";

const GROUPS = [
  { value: "all", label: "সবাই" },
  { value: "teen", label: "কিশোর" },
  { value: "youth", label: "তরুণ" },
  { value: "adult", label: "প্রাপ্তবয়স্ক" },
  { value: "guardian", label: "অভিভাবক" },
];
const inputClass =
  "min-h-11 w-full rounded-xl border border-border-sage bg-white px-4 py-2 focus:border-emerald-hover focus:outline-none";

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

  const chip = (value: string, label: string) => (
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
      {label}
    </ActionButton>
  );

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-emerald-deep sm:text-3xl">
          কমিউনিটি অঙ্গীকারের দেয়াল
        </h1>
        <p className="leading-[1.7] text-text-muted">
          ব্যক্তিগত তথ্য গোপন রেখে পারস্পরিক অনুপ্রেরণায় ফজরের অঙ্গীকারের উদাহরণ। যাঁরা নিজে থেকে প্রকাশ্যে
          দেখাতে সম্মতি দিয়েছেন, শুধু তাঁরাই এখানে — নাম-পরিচয় ছাড়াই, নিরাপদ লেবেলে। শিশুদের অঙ্গীকার কখনো
          এই দেয়ালে আসে না। এটি কোনো র‍্যাংকিং নয়; প্রিয়জনের জন্য দোয়া আর উৎসাহের জায়গা।
        </p>
      </div>

      {mode === "demo" ? <DemoModeNote /> : null}
      {reportMsg ? (
        <StatusState variant="success" title="জানানো হয়েছে" description={reportMsg} />
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {chip("all", "সব অঙ্গীকার")}
        {chip("ongoing", "চলমান")}
        {chip("completed", "৪০ দিন সম্পন্ন")}
        <ActionButton
          onClick={() => setFilterOpen((v) => !v)}
          aria-expanded={filterOpen}
          className="min-h-11 rounded-full border border-emerald-deep bg-white px-4 py-1.5 text-sm font-semibold text-emerald-deep hover:bg-sage"
        >
          ফিল্টার করুন
        </ActionButton>
      </div>

      {filterOpen ? (
        <div className="grid gap-3 rounded-card border border-border-sage bg-white p-4 shadow-card sm:grid-cols-2">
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
              কারা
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
                className={`rounded-card border bg-white p-5 shadow-card ${
                  day === 40 ? "border-gold" : "border-border-sage"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-lg font-bold text-ink">{entry.label}</p>
                  {day !== null ? (
                    <Badge kind={day === 40 ? "gold" : "verified"}>
                      {day === 40 ? "৪০ দিন সম্পন্ন" : `${day}তম দিন চলছে`}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-sm leading-[1.7] text-text-muted">
                  {districtNameBn(entry.districtCode)}
                  {entry.startDate ? ` · শুরু ${formatDateBn(entry.startDate)}` : ""}
                </p>
                <p className="mt-3 leading-[1.7]">
                  {day === 40
                    ? "আলহামদুলিল্লাহ, ৪০ দিনের ফজর অঙ্গীকার সম্পন্ন। আল্লাহ কবুল করুন।"
                    : "ভোরের আলোয় মসজিদের পথে — দোয়ায় রাখুন, আপনিও যোগ দিন।"}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-sage pt-3">
                  <ActionButton
                    onClick={() => void share(entry)}
                    className="min-h-11 rounded-full border border-gold bg-cream px-4 py-1.5 text-sm font-semibold text-ink hover:bg-sage"
                  >
                    {sharedSerial === entry.serialNumber
                      ? "শেয়ার হয়েছে, জাযাকাল্লাহ"
                      : "মাশাআল্লাহ, শেয়ার করুন"}
                  </ActionButton>
                  <ActionButton
                    onClick={() => setReportSerial(entry.serialNumber)}
                    className="min-h-11 rounded-full px-3 py-1.5 text-sm font-semibold text-text-muted hover:bg-sage"
                  >
                    জানান
                  </ActionButton>
                  <span className="ml-auto text-sm text-text-muted">
                    {formatSerial(entry.serialNumber)}
                  </span>
                </div>
                {reportSerial === entry.serialNumber ? (
                  <form
                    className="mt-3 space-y-3 rounded-xl bg-cream p-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submitReport();
                    }}
                  >
                    <p className="text-sm font-semibold">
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
                        পাঠান
                      </ActionButton>
                      <ActionButton
                        onClick={() => setReportSerial(null)}
                        className={buttonClass("secondary")}
                      >
                        বাতিল
                      </ActionButton>
                    </div>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <div className="rounded-card border border-gold bg-cream p-5">
        <h2 className="font-bold text-emerald-deep">গোপনীয়তা ও নৈতিক নীতিমালা</h2>
        <p className="mt-1 leading-[1.7]">
          এই দেয়ালে কারো আসল নাম, ছবি, ফোন নম্বর বা শিশুদের কোনো তথ্য প্রদর্শিত হয় না। এটি কোনো
          প্রতিযোগিতা বা লিডারবোর্ড নয় — পরকালের জন্য একে অপরকে টেনে তোলার চেষ্টা মাত্র।
        </p>
      </div>

      <p className="leading-[1.7]">
        নিজের অঙ্গীকার যোগ করতে{" "}
        <PendingLink href="/pledge" className="font-semibold text-emerald-deep underline">
          ৪০ দিনের অঙ্গীকার
        </PendingLink>{" "}
        করুন — প্রকাশ্যে দেখানো সম্পূর্ণ ঐচ্ছিক।
      </p>
    </div>
  );
}
