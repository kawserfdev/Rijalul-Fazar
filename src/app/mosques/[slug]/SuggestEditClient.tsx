"use client";

import { useState } from "react";
import { ActionButton } from "@/components/ui/PendingButton";
import { StatusState } from "@/components/ui/StatusState";
import { buttonClass } from "@/components/ui/design";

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

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <ActionButton onClick={() => void share()} className={buttonClass("secondary")}>
          {shared ? "লিংক কপি হয়েছে" : "শেয়ার করুন"}
        </ActionButton>
        <ActionButton onClick={() => setOpen((v) => !v)} className={buttonClass("quiet")}>
          তথ্য সংশোধনের অনুরোধ
        </ActionButton>
      </div>
      {message ? <StatusState variant="success" title="পৌঁছেছে" description={message} /> : null}
      {error ? <StatusState variant="error" title="সমস্যা হয়েছে" description={error} /> : null}
      {open ? (
        <form
          className="space-y-3 rounded-card border border-border-sage bg-cream p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label htmlFor="suggest-field" className="block text-sm font-semibold">
            কোন তথ্য বদলাবে?
          </label>
          <select
            id="suggest-field"
            className={inputClass}
            value={field}
            onChange={(e) => setField(e.target.value)}
          >
            <option value="jamaat_time">ফজর জামাতের সময়</option>
            <option value="name">মসজিদের নাম</option>
            <option value="area">এলাকা</option>
            <option value="other">অন্য কিছু</option>
          </select>
          <label htmlFor="suggest-text" className="block text-sm font-semibold">
            সঠিক তথ্যটা লিখুন
          </label>
          <textarea
            id="suggest-text"
            required
            maxLength={500}
            className={inputClass}
            value={suggestion}
            onChange={(e) => setSuggestion(e.target.value)}
          />
          <ActionButton type="submit" className={buttonClass("primary")}>
            যাচাইয়ের জন্য পাঠান
          </ActionButton>
        </form>
      ) : null}
    </div>
  );
}
