"use client";

import { useState } from "react";
import { ActionButton } from "@/components/ui/PendingButton";
import { StatusState } from "@/components/ui/StatusState";
import { buttonClass } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";

const inputClass =
  "min-h-11 w-full rounded-xl border border-border-sage bg-white px-4 py-2 focus:border-emerald-hover focus:outline-none";

export function SuggestEditClient({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [field, setField] = useState("jamaat_time");
  const [suggestion, setSuggestion] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shared, setShared] = useState(false);

  async function share() {
    try {
      if (navigator.share) await navigator.share({ url: window.location.href });
      else await navigator.clipboard.writeText(window.location.href);
      setShared(true);
    } catch {
      /* cancelled */
    }
  }

  async function submit() {
    setError(null);
    try {
      const response = await fetch("/api/mosques/suggest-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, field, suggestion: suggestion.trim() }),
      });
      const body = await response.json();
      if (response.ok && body.ok) {
        setMessage("ধন্যবাদ! সংশোধনের অনুরোধ যাচাইয়ের জন্য পৌঁছেছে।");
        setOpen(false);
        setSuggestion("");
      } else setError(body.messageBn ?? "পাঠানো যায়নি, আবার চেষ্টা করুন।");
    } catch {
      setError("নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    }
  }

  const options = [
    { value: "jamaat_time", icon: "schedule", label: "ফজরের আজান বা জামাতের সময় পরিবর্তন" },
    { value: "name", icon: "badge", label: "মসজিদের নাম (বাংলা/ইংরেজি) ভুল" },
    { value: "area", icon: "pin_drop", label: "ঠিকানা বা ম্যাপ পিন ভুল" },
    { value: "other", icon: "info", label: "মসজিদটি বর্তমানে নিষ্ক্রিয়/বন্ধ বা অন্য কিছু" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <ActionButton onClick={() => void share()} className={buttonClass("secondary")}>
          <Icon name={shared ? "check_circle" : "share"} size={20} filled={shared} />
          {shared ? "মসজিদের লিংক কপি করা হয়েছে!" : "শেয়ার করুন"}
        </ActionButton>
        <ActionButton
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={buttonClass("quiet")}
        >
          <Icon name="edit" size={20} /> তথ্য সংশোধনের অনুরোধ
        </ActionButton>
      </div>
      {message ? <StatusState variant="success" title="পৌঁছেছে" description={message} /> : null}
      {error ? <StatusState variant="error" title="সমস্যা হয়েছে" description={error} /> : null}
      {open ? (
        /* 5.5 suggest-an-edit modal, rendered as an inline card */
        <form
          className="flex flex-col gap-4 rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="flex items-start justify-between gap-3 border-b border-border-sage pb-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-sage bg-sage text-emerald-deep">
                <Icon name="edit" size={20} />
              </span>
              <div>
                <h2 className="font-bold text-emerald-deep">
                  মসজিদের তথ্য সংশোধনের অনুরোধ (Suggest an Edit)
                </h2>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-gold bg-cream px-3 py-0.5 text-xs font-semibold text-ink">
                  <Icon name="mosque" size={14} filled /> যাচাইয়ের পরই তথ্য বদলাবে
                </span>
              </div>
            </div>
            <ActionButton
              onClick={() => setOpen(false)}
              aria-label="বন্ধ করুন"
              className="min-h-11 min-w-11 rounded-lg text-text-muted hover:bg-sage"
            >
              <Icon name="close" size={22} />
            </ActionButton>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-ink">কোন তথ্য বদলাবে?</legend>
            {options.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 leading-[1.7] ${
                  field === option.value
                    ? "border-emerald-deep bg-cream"
                    : "border-border-sage bg-sage"
                }`}
              >
                <input
                  type="radio"
                  name="suggest-field"
                  value={option.value}
                  checked={field === option.value}
                  onChange={(e) => setField(e.target.value)}
                  className="h-5 w-5 shrink-0 accent-emerald-800"
                />
                <Icon name={option.icon} size={20} className="shrink-0 text-emerald-deep" />
                <span className="font-medium text-ink">{option.label}</span>
              </label>
            ))}
          </fieldset>

          <div className="flex flex-col gap-1">
            <label htmlFor="suggest-text" className="block text-sm font-semibold text-ink">
              সঠিক ফজরের জামাতের সময় / সংশোধিত তথ্য
            </label>
            <textarea
              id="suggest-text"
              required
              maxLength={500}
              className={inputClass}
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
            />
            <p className="flex items-center gap-1 text-xs leading-[1.7] text-text-muted">
              <Icon name="info" size={16} className="shrink-0 text-emerald-deep" />
              কারণ বা মন্তব্যসহ লিখলে যাচাই সহজ হয়। আপনার ব্যক্তিগত তথ্য প্রকাশ্যে দেখানো হবে না।
            </p>
          </div>

          <div className="flex flex-col items-center gap-2 sm:flex-row">
            <ActionButton type="submit" className={buttonClass("primary", "w-full sm:w-auto")}>
              <Icon name="send" size={20} /> সংশোধন প্রস্তাব পাঠান
            </ActionButton>
            <ActionButton
              onClick={() => setOpen(false)}
              className={buttonClass("secondary", "w-full sm:w-auto")}
            >
              <Icon name="close" size={20} /> বাতিল করুন
            </ActionButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}
