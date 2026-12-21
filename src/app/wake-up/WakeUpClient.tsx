"use client";

import { useState } from "react";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { StatusState } from "@/components/ui/StatusState";
import { getOrCreateClientToken } from "@/lib/client-token";
import { buildWakeUpInviteText, buildWakeUpInviteUrl } from "@/lib/phase3";

/**
 * Wake-Up Chain invite generator. Fully client-side: no names, phone
 * numbers, or contacts are collected. Generating an invite only bumps
 * an anonymous counter (best effort) for aggregate reporting.
 */
export function WakeUpClient() {
  const [inviteText, setInviteText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setError(null);
    setCopied(false);
    const origin = window.location.origin;
    setInviteText(buildWakeUpInviteText(origin));
    // Anonymous aggregate counter only; failure never blocks the invite.
    try {
      await fetch("/api/wake-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientToken: getOrCreateClientToken() }),
      });
    } catch {
      // Offline or counter unavailable — invite text is already ready.
    }
  }

  async function copyInvite() {
    if (!inviteText) return;
    try {
      await navigator.clipboard.writeText(inviteText);
      setCopied(true);
    } catch {
      setError("কপি করা যায়নি। লেখাটি নিজে নির্বাচন করে কপি করুন।");
    }
  }

  const shareUrl =
    inviteText && typeof window !== "undefined"
      ? `https://wa.me/?text=${encodeURIComponent(inviteText)}`
      : null;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">
          জাগরণ শৃঙ্খল (Wake-Up Chain)
        </h1>
        <p className="leading-[1.7] text-slate-700">
          ফজরে জাগা সহজ হয় যখন কেউ পাশে থাকে। একজন বন্ধু বা পরিবারের সদস্যকে আমন্ত্রণ জানান — তিনি
          আরেকজনকে ডাকবেন, এভাবেই শৃঙ্খল বাড়বে। এখানে কোনো নাম, মোবাইল নম্বর বা যোগাযোগের তথ্য সংগ্রহ করা
          হয় না; আমন্ত্রণটি আপনি নিজে পাঠাবেন।
        </p>
        <ul className="list-disc space-y-1 pl-5 leading-[1.7] text-slate-700">
          <li>ইশার পর তাড়াতাড়ি ঘুমান, ফজরের আগে একে অপরকে জাগিয়ে দিন।</li>
          <li>শিশুরা সবসময় অভিভাবকের সঙ্গে মসজিদে যাবে।</li>
          <li>কাউকে লজ্জা দেওয়া নয় — শুধু উৎসাহ আর দোয়া।</li>
        </ul>
      </div>

      <ActionButton
        onClick={generate}
        className="min-h-11 w-full rounded-xl bg-emerald-800 px-5 py-2.5 font-semibold text-white hover:bg-emerald-900 sm:w-auto"
      >
        আমন্ত্রণ তৈরি করুন
      </ActionButton>

      {error ? <StatusState variant="error" title="সমস্যা হয়েছে" description={error} /> : null}
      {copied ? (
        <StatusState
          variant="success"
          title="কপি হয়েছে"
          description="আমন্ত্রণের লেখা কপি হয়েছে। এখন যাকে চান পাঠিয়ে দিন।"
        />
      ) : null}

      {inviteText ? (
        <section
          aria-label="আপনার আমন্ত্রণ"
          className="space-y-3 rounded-2xl border border-emerald-100 bg-white p-5"
        >
          <h2 className="text-lg font-bold text-slate-950">আপনার আমন্ত্রণ</h2>
          <pre className="rounded-xl bg-slate-50 p-4 font-sans leading-[1.7] whitespace-pre-wrap text-slate-800">
            {inviteText}
          </pre>
          <div className="flex flex-wrap gap-2">
            <ActionButton
              onClick={copyInvite}
              className="min-h-11 rounded-xl bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800"
            >
              লেখা কপি করুন
            </ActionButton>
            {shareUrl ? (
              <PendingLink
                href={shareUrl}
                className="inline-flex min-h-11 items-center rounded-xl border border-emerald-200 bg-white px-4 font-semibold text-emerald-900 no-underline hover:bg-emerald-50"
              >
                WhatsApp-এ পাঠান
              </PendingLink>
            ) : null}
          </div>
          <p className="text-sm text-slate-500">
            সরাসরি লিংক:{" "}
            {typeof window !== "undefined"
              ? buildWakeUpInviteUrl(window.location.origin)
              : "/wake-up"}
          </p>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <PendingLink
          href="/pledge"
          className="inline-flex min-h-11 items-center rounded-xl bg-emerald-800 px-4 font-semibold text-white no-underline hover:bg-emerald-900"
        >
          ৪০ দিনের অঙ্গীকার করুন
        </PendingLink>
        <PendingLink
          href="/safety"
          className="inline-flex min-h-11 items-center rounded-xl border border-emerald-200 bg-white px-4 font-semibold text-emerald-900 no-underline hover:bg-emerald-50"
        >
          অভিভাবক নিরাপত্তা নির্দেশিকা
        </PendingLink>
      </div>
    </div>
  );
}
