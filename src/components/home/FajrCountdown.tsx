"use client";

import { useSyncExternalStore } from "react";
import { nextApproxDhakaFajr, toBanglaDigits } from "@/lib/prayer-time";

function formatDhakaTime(date: Date): string {
  const dhaka = new Date(date.getTime() + 6 * 3600000);
  let hours = dhaka.getUTCHours();
  const minutes = dhaka.getUTCMinutes();
  const suffix = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${toBanglaDigits(hours)}:${toBanglaDigits(String(minutes).padStart(2, "0"))} ${suffix}`;
}

export function FajrCountdown() {
  const nowMs = useSyncExternalStore(
    (onChange) => {
      const timer = setInterval(onChange, 1000);
      return () => clearInterval(timer);
    },
    () => Math.floor(Date.now() / 1000) * 1000,
    () => null
  );
  const now = nowMs === null ? null : new Date(nowMs);

  if (!now) {
    return (
      <div className="flex items-end gap-6" aria-busy="true">
        <p className="text-3xl font-bold text-emerald-deep">—:—</p>
        <p className="text-sm text-text-muted">সময় হিসাব হচ্ছে…</p>
      </div>
    );
  }

  const fajr = nextApproxDhakaFajr(now);
  const remaining = Math.max(0, fajr.getTime() - now.getTime());
  const totalSeconds = Math.floor(remaining / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const countdown = `${toBanglaDigits(h)}:${toBanglaDigits(String(m).padStart(2, "0"))}:${toBanglaDigits(String(s).padStart(2, "0"))}`;

  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
      <div>
        <p className="text-4xl font-bold leading-none text-emerald-deep">{formatDhakaTime(fajr)}</p>
        <p className="mt-1 text-sm text-text-muted">(আনুমানিক)</p>
      </div>
      <div className="border-l border-border-sage pl-6">
        <p className="text-sm text-text-muted">বাকি সময়</p>
        <p className="text-3xl font-bold leading-none text-ink" aria-live="off">
          {countdown}
        </p>
      </div>
    </div>
  );
}
