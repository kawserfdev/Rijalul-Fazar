"use client";

import { useEffect, useState } from "react";
import { PendingLink } from "@/components/ui/PendingButton";
import { DemoModeNote } from "@/components/ui/DemoModeNote";
import { StatusState } from "@/components/ui/StatusState";
import { formatDateBn, formatSerial } from "@/lib/date";
import { districtNameBn } from "@/lib/districts";

type WallEntry = {
  serialNumber: number;
  label: string;
  districtCode: string;
  startDate: string;
};

export function WallClient({ initialMode }: { initialMode: "demo" | "supabase" }) {
  const [entries, setEntries] = useState<WallEntry[]>([]);
  const [mode, setMode] = useState<"demo" | "supabase">(initialMode);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pledge-wall", { cache: "no-store" })
      .then((response) => response.json())
      .then((body) => {
        if (!cancelled && body.ok) {
          setMode(body.mode);
          setEntries(body.entries);
        } else if (!cancelled) {
          setError("তথ্য লোড করা যায়নি।");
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

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">অঙ্গীকারের দেয়াল</h1>
        <p className="leading-[1.7] text-slate-700">
          যাঁরা নিজে থেকে প্রকাশ্যে দেখাতে সম্মতি দিয়েছেন, শুধু তাঁদের অঙ্গীকার এখানে দেখা যায় — নাম-পরিচয়
          ছাড়াই, নিরাপদ লেবেলে। শিশুদের অঙ্গীকার কখনো এই দেয়ালে আসে না। এটি কোনো র‍্যাংকিং নয়, পারস্পরিক
          উৎসাহের জায়গা।
        </p>
      </div>

      {mode === "demo" ? <DemoModeNote /> : null}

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
          description="কেউ প্রকাশ্যে দেখাতে সম্মতি দিলেই তাঁর অঙ্গীকার এখানে দেখা যাবে। কোনো বানানো তথ্য দেখানো হয় না।"
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {entries.map((entry) => (
            <li
              key={entry.serialNumber}
              className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs"
            >
              <p className="font-bold text-emerald-900">{entry.label}</p>
              <p className="mt-1 text-sm leading-[1.7] text-slate-600">
                {formatSerial(entry.serialNumber)} · {districtNameBn(entry.districtCode)}
                {entry.startDate ? ` · শুরু ${formatDateBn(entry.startDate)}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}

      <p className="text-sm leading-[1.7] text-slate-700">
        নিজের অঙ্গীকার যোগ করতে{" "}
        <PendingLink
          href="/pledge"
          className="font-semibold text-emerald-800 hover:text-emerald-900"
        >
          ৪০ দিনের অঙ্গীকার
        </PendingLink>{" "}
        করুন — প্রকাশ্যে দেখানো সম্পূর্ণ ঐচ্ছিক।
      </p>
    </div>
  );
}
