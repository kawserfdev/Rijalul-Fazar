"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { toBanglaDigits } from "@/lib/prayer-time";

/** Live Dhaka clock chip, as in the Stitch header (ঢাকা ৫:০১ AM). */
export function DhakaClockChip() {
  const [label, setLabel] = useState("ঢাকা");
  useEffect(() => {
    const update = () => {
      const time = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }).format(new Date());
      setLabel(`ঢাকা ${toBanglaDigits(time)}`);
    };
    update();
    const id = setInterval(update, 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <PendingLink
      href="/checkin"
      aria-label="ঢাকার বর্তমান সময় ও ফজর চেক-ইন"
      className="hidden min-h-10 items-center gap-1 rounded-full border border-gold bg-cream px-3 py-1 text-ink no-underline transition-colors hover:bg-pending-bg sm:inline-flex"
    >
      <Icon name="schedule" size={16} className="text-emerald-deep" />
      <span className="font-label text-label-sm tabular-nums">{label}</span>
    </PendingLink>
  );
}

/** Notification bell with an honest empty-state dropdown. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <ActionButton
        aria-label="নোটিফিকেশন"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="h-10 w-10 rounded-full border border-border-sage bg-sage text-emerald-deep transition-colors hover:bg-verified-bg"
      >
        <Icon name="notifications" size={20} />
      </ActionButton>
      {open ? (
        <div
          role="status"
          className="absolute right-0 z-40 mt-2 w-64 rounded-lg border border-border-sage bg-white p-4 shadow-card"
        >
          <p className="flex items-center gap-2 font-label text-label-lg text-emerald-deep">
            <Icon name="notifications_active" size={18} /> নোটিফিকেশন
          </p>
          <p className="mt-1 font-body text-body-md text-text-muted">
            এখনো কোনো নোটিফিকেশন নেই। ক্যাম্পেইনের খবর এখানেই পাবেন, ইনশাআল্লাহ।
          </p>
        </div>
      ) : null}
    </div>
  );
}
