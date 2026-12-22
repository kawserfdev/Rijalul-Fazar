"use client";

import { useState, useSyncExternalStore } from "react";
import { ActionButton } from "@/components/ui/PendingButton";
import { buttonClass, Card, SectionHeading } from "@/components/ui/design";
import { StatusState } from "@/components/ui/StatusState";
import {
  parseSafetyChecklist,
  SAFETY_CHECKLIST_ITEMS,
  SAFETY_CHECKLIST_KEY,
  safetyProgress,
  toggleSafetyItem,
  type SafetyChecklistId,
} from "@/lib/safety-checklist";
import { toBanglaDigits } from "@/lib/date";

const inputClass =
  "min-h-11 w-full rounded-xl border border-border-sage bg-white px-4 py-2 focus:border-emerald-hover focus:outline-none";
const labelClass = "block text-sm font-semibold text-ink";

let cachedRaw: string | null = null;
let cachedTicks: SafetyChecklistId[] = [];

function readTicks(): SafetyChecklistId[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SAFETY_CHECKLIST_KEY);
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedTicks = parseSafetyChecklist(raw);
  }
  return cachedTicks;
}

function subscribeTicks(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** Interactive family checklist — ticks stay on this device only. */
export function SafetyChecklist() {
  const stored = useSyncExternalStore(subscribeTicks, readTicks, () => null);
  const [local, setLocal] = useState<SafetyChecklistId[] | null>(null);
  const done = local ?? stored ?? [];
  const loaded = stored !== null;

  const toggle = (id: SafetyChecklistId) => {
    const next = toggleSafetyItem(done, id);
    setLocal(next);
    try {
      window.localStorage.setItem(SAFETY_CHECKLIST_KEY, JSON.stringify(next));
    } catch {
      // Device storage unavailable; ticks still work for this visit.
    }
  };

  const progress = safetyProgress(done);

  return (
    <Card tone="cream">
      <SectionHeading eyebrow="পরিবারের জন্য" title="নিরাপত্তা চেকলিস্ট">
        একটা একটা করে টিক দিন — তাড়া নেই। টিকগুলো শুধু এই ফোনেই থাকে, কোথাও পাঠানো হয় না।
      </SectionHeading>
      <p className="mt-2 text-sm font-semibold text-emerald-deep" aria-live="polite">
        {loaded
          ? `${toBanglaDigits(progress.done)}/${toBanglaDigits(progress.total)} সম্পন্ন`
          : "লোড হচ্ছে…"}
        {progress.complete ? " — মাশাআল্লাহ! পরিবারের প্রস্তুতি সম্পূর্ণ।" : ""}
      </p>
      <ul className="mt-4 space-y-2">
        {SAFETY_CHECKLIST_ITEMS.map((item) => {
          const checked = done.includes(item.id);
          return (
            <li key={item.id}>
              <label
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 ${
                  checked ? "border-verified-border bg-verified-bg" : "border-border-sage bg-white"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(item.id)}
                  className="h-5 w-5 shrink-0 accent-emerald-deep"
                />
                <span className="leading-[1.6]">{item.label}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

type EscalationState = "idle" | "sending" | "sent" | "error";

/** Safety concern report — pending moderation, never published. */
export function SafetyEscalationForm() {
  const [category, setCategory] = useState("unsafe_practice");
  const [mosqueName, setMosqueName] = useState("");
  const [details, setDetails] = useState("");
  const [contact, setContact] = useState("");
  const [state, setState] = useState<EscalationState>("idle");
  const [message, setMessage] = useState("");

  const submit = async () => {
    setState("sending");
    setMessage("");
    try {
      const res = await fetch("/api/safety/escalation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          category,
          mosqueName: mosqueName.trim() || null,
          details: details.trim(),
          reporterContact: contact.trim() || null,
        }),
      });
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        setState("error");
        setMessage(data?.message ?? "এই মুহূর্তে জানানো যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।");
        return;
      }
      setState("sent");
      setDetails("");
    } catch {
      setState("error");
      setMessage("সংযোগে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।");
    }
  };

  return (
    <Card>
      <SectionHeading eyebrow="কিছু ঠিক না লাগলে" title="নিরাপত্তা বিষয়ে জানান">
        কোনো অনিরাপদ অভ্যাস বা গোপনীয়তার ঝুঁকি দেখলে এখানে জানান। লেখাটি শুধু দায়িত্বশীল অ্যাডমিন দেখবেন,
        কোথাও প্রকাশ হবে না। অনুগ্রহ করে কোনো শিশুর নাম, ছবি, ফোন নম্বর বা বাসার ঠিকানা লিখবেন না।
      </SectionHeading>
      {state === "sent" ? (
        <div className="mt-4">
          <StatusState
            variant="success"
            title="জাযাকুমুল্লাহু খাইরান — জানানো হয়েছে"
            description="বিষয়টি যাচাইয়ের অপেক্ষায় আছে। শিশুদের নিরাপত্তায় আপনার সচেতনতাই বড় শক্তি।"
          />
        </div>
      ) : (
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div>
            <label htmlFor="escalationCategory" className={labelClass}>
              বিষয়ের ধরন
            </label>
            <select
              id="escalationCategory"
              className={inputClass}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="unsafe_practice">অনিরাপদ অভ্যাস</option>
              <option value="privacy_concern">গোপনীয়তার ঝুঁকি</option>
              <option value="organizer_conduct">সংগঠকের আচরণ</option>
              <option value="other">অন্যান্য</option>
            </select>
          </div>
          <div>
            <label htmlFor="escalationMosque" className={labelClass}>
              মসজিদের নাম (ঐচ্ছিক)
            </label>
            <input
              id="escalationMosque"
              className={inputClass}
              maxLength={160}
              value={mosqueName}
              onChange={(e) => setMosqueName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="escalationDetails" className={labelClass}>
              বিস্তারিত *
            </label>
            <textarea
              id="escalationDetails"
              className={inputClass}
              rows={4}
              maxLength={1500}
              required
              minLength={10}
              value={details}
              placeholder="কী দেখেছেন, কবে — শিশুর পরিচয় ছাড়া লিখুন"
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="escalationContact" className={labelClass}>
              আপনার যোগাযোগ (ঐচ্ছিক, গোপন থাকবে)
            </label>
            <input
              id="escalationContact"
              className={inputClass}
              maxLength={160}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
          </div>
          {state === "error" ? (
            <StatusState variant="error" title="জানানো যায়নি" description={message} />
          ) : null}
          <ActionButton
            type="submit"
            pending={state === "sending"}
            disabled={details.trim().length < 10}
            className={buttonClass("gold", "w-full sm:w-auto")}
          >
            গোপনে জানান
          </ActionButton>
        </form>
      )}
    </Card>
  );
}
