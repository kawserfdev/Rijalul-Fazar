"use client";

import { useState, useSyncExternalStore } from "react";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { Badge, Card, SectionHeading, buttonClass } from "@/components/ui/design";
import { StatusState } from "@/components/ui/StatusState";
import { getOrCreateClientToken } from "@/lib/client-token";
import { buildWakeUpInviteText } from "@/lib/phase3";
import {
  CHAIN_TYPE_LABELS,
  buildChainInviteUrl,
  loadChains,
  parseChainInvite,
  saveChains,
  type ChainType,
  type WakeUpChain,
} from "@/lib/wake-up-chains";

/**
 * Wake-Up Chain (Module 8). Device-local chains only: no names of other
 * people, phone numbers or contacts are collected or sent anywhere.
 * The invite link carries just the chain name/type/reminder time.
 */
export function WakeUpClient() {
  const storedChains = useSyncExternalStore(
    () => () => {},
    () => loadChains(window.localStorage),
    () => [] as WakeUpChain[]
  );
  const [chainsOverride, setChainsOverride] = useState<WakeUpChain[] | null>(null);
  const chains = chainsOverride ?? storedChains;
  const [name, setName] = useState("");
  const [type, setType] = useState<ChainType>("family");
  const [time, setTime] = useState("05:00");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inviteDismissed, setInviteDismissed] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [leaveTarget, setLeaveTarget] = useState<WakeUpChain | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const inviteFromUrl = useSyncExternalStore(
    () => () => {},
    () => parseChainInvite(window.location.search),
    () => null
  );

  function persist(next: WakeUpChain[]) {
    setChainsOverride(next);
    saveChains(window.localStorage, next);
  }

  async function bumpCounter() {
    try {
      await fetch("/api/wake-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientToken: getOrCreateClientToken() }),
      });
    } catch {
      // Anonymous counter only; never blocks the chain.
    }
  }

  async function createChain() {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("শৃঙ্খলের একটা নাম দিন — যেমন ‘আমাদের পরিবার’।");
      return;
    }
    setError(null);
    const chain: WakeUpChain = {
      id: `chain-${Date.now()}`,
      name: trimmed.slice(0, 60),
      type,
      reminderTime: time,
      reminderNote: "",
      createdAt: new Date().toISOString(),
      joinedViaInvite: false,
    };
    persist([chain, ...chains]);
    setSelectedId(chain.id);
    setName("");
    setMessage("মাশাআল্লাহ! শৃঙ্খল তৈরি। এখন আমন্ত্রণ লিংকটা আপনজনদের পাঠিয়ে দিন।");
    await bumpCounter();
  }

  function acceptInvite() {
    if (!invite) return;
    if (!chains.some((c) => c.id === invite.id)) persist([invite, ...chains]);
    setSelectedId(invite.id);
    setInviteDismissed(true);
    setMessage("আলহামদুলিল্লাহ, শৃঙ্খলে যোগ দিয়েছেন। ভোরে একে অপরকে জাগিয়ে তুলুন।");
  }

  async function copyText(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(done);
    } catch {
      setError("কপি করা যায়নি। লেখাটি নিজে নির্বাচন করে কপি করুন।");
    }
  }

  const selected = chains.find((c) => c.id === selectedId) ?? null;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const invite = inviteFromUrl;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-emerald-deep sm:text-3xl">
          ওয়েক-আপ চেইন (Wake-Up Chain)
        </h1>
        <p className="leading-[1.7] text-text-muted">
          প্রিয়জনকে ফজরের জন্য জাগিয়ে তোলার ছোট্ট শৃঙ্খল। নিজে জাগুন, বাবা-মা আর আপনজনদেরও ডাকুন — পরকালের
          পথে একসাথে হাঁটাই তো আসল ভালোবাসা। এখানে কারো নাম, মোবাইল নম্বর বা যোগাযোগের তথ্য সংগ্রহ করা
          হয় না; শৃঙ্খল থাকে শুধু এই device-এ।
        </p>
      </div>

      {message ? <StatusState variant="success" title="হয়ে গেছে" description={message} /> : null}
      {error ? <StatusState variant="error" title="একটু দেখুন" description={error} /> : null}

      {invite && !inviteDismissed ? (
        <Card tone="cream">
          <SectionHeading eyebrow="আমন্ত্রণ এসেছে" title={`‘${invite.name}’ শৃঙ্খলে যোগ দেবেন?`}>
            {CHAIN_TYPE_LABELS[invite.type]} · ভোর {invite.reminderTime}-এ একে অপরকে জাগিয়ে তোলার
            কথা। যোগ দিলে শৃঙ্খলটি শুধু এই device-এ সংরক্ষিত হবে।
          </SectionHeading>
          <div className="mt-4 flex flex-wrap gap-2">
            <ActionButton onClick={acceptInvite} className={buttonClass("primary")}>
              যোগ দিই, ইনশাআল্লাহ
            </ActionButton>
            <ActionButton
              onClick={() => setInviteDismissed(true)}
              className={buttonClass("secondary")}
            >
              এখন নয়
            </ActionButton>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <SectionHeading eyebrow="আমন্ত্রণ-ভিত্তিক" title="নতুন ওয়েক-আপ চেইন তৈরি করুন" />
          <label className="mt-4 block">
            <span className="text-sm font-semibold">শৃঙ্খলের নাম</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="আমাদের পরিবার"
              className="mt-1 min-h-11 w-full rounded-button border border-border-sage px-3"
            />
          </label>
          <p className="mt-4 text-sm font-semibold">দলের ধরন</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(Object.keys(CHAIN_TYPE_LABELS) as ChainType[]).map((key) => (
              <ActionButton
                key={key}
                onClick={() => setType(key)}
                className={buttonClass(type === key ? "primary" : "secondary")}
              >
                {CHAIN_TYPE_LABELS[key]}
              </ActionButton>
            ))}
          </div>
          <label className="mt-4 block">
            <span className="text-sm font-semibold">ফজরের ডাকের সময়</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-button border border-border-sage px-3"
            />
          </label>
          <p className="mt-3 rounded-button bg-sage p-3 text-sm leading-[1.7]">
            গোপনীয়তা: শুধু আপনার পাঠানো লিংকেই যোগ দেওয়া যায়। শিশুরা অভিভাবকের তত্ত্বাবধানে থাকবে — কারো
            ফোন নম্বর কখনো প্রকাশ হয় না।
          </p>
          <ActionButton onClick={createChain} className={buttonClass("primary", "mt-4 w-full")}>
            ওয়েক-আপ চেইন তৈরি করুন
          </ActionButton>
        </Card>

        <div className="space-y-6">
          <Card>
            <SectionHeading title="কীভাবে কাজ করে?" />
            <ol className="mt-3 list-decimal space-y-2 pl-5 leading-[1.7]">
              <li>শৃঙ্খল তৈরি করুন — নাম আর ধরন দিলেই হবে।</li>
              <li>লিংকটা শুধু বিশ্বস্ত আপনজনদের পাঠান।</li>
              <li>ভোরে নিজে জেগে শৃঙ্খলের অন্যদের ডাকুন।</li>
              <li>ইশার পর তাড়াতাড়ি ঘুমান, কাউকে লজ্জা নয় — শুধু উৎসাহ আর দোয়া।</li>
            </ol>
          </Card>
          <Card tone="cream">
            <SectionHeading title="আজকের ভোরের অনুপ্রেরণা" />
            <p className="mt-2 leading-[1.7]">
              “যে ব্যক্তি ফজরের সালাত আদায় করল, সে আল্লাহর জিম্মায় রইল।” — সহীহ মুসলিম
            </p>
          </Card>
        </div>
      </div>

      <section aria-label="আমার শৃঙ্খলসমূহ" className="space-y-3">
        <SectionHeading eyebrow="শুধু এই device-এ" title="আমার ওয়েক-আপ চেইনসমূহ" />
        {chains.length === 0 ? (
          <Card tone="sage">
            <p className="leading-[1.7]">
              এখনো কোনো শৃঙ্খল নেই। পরিবারের জন্য একটা বানিয়ে ফেলুন — বাবা-মাকে ফজরে ডাকাটাও সদকা।
            </p>
          </Card>
        ) : (
          chains.map((chain) => (
            <Card key={chain.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-emerald-deep">{chain.name}</h3>
                <Badge kind="verified">
                  {CHAIN_TYPE_LABELS[chain.type]} · ভোর {chain.reminderTime}
                </Badge>
              </div>
              {chain.reminderNote ? (
                <p className="mt-2 text-sm leading-[1.7]">মনে করিয়ে দেওয়া: {chain.reminderNote}</p>
              ) : null}
              <p className="mt-2 break-all text-sm text-text-muted">
                আমন্ত্রণ লিংক: {buildChainInviteUrl(origin, chain)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <ActionButton
                  onClick={() => {
                    setSelectedId(chain.id);
                    setNoteDraft(chain.reminderNote);
                  }}
                  className={buttonClass("secondary")}
                >
                  চেইন রুমে প্রবেশ করুন
                </ActionButton>
                <ActionButton
                  onClick={() =>
                    copyText(buildChainInviteUrl(origin, chain), "আমন্ত্রণ লিংক কপি হয়েছে।")
                  }
                  className={buttonClass("secondary")}
                >
                  লিংক কপি করুন
                </ActionButton>
                <PendingLink
                  href={`https://wa.me/?text=${encodeURIComponent(`${buildWakeUpInviteText(origin)}\nশৃঙ্খল: ${buildChainInviteUrl(origin, chain)}`)}`}
                  className={buttonClass("gold")}
                >
                  WhatsApp-এ পাঠান
                </PendingLink>
                <ActionButton
                  onClick={() => setLeaveTarget(chain)}
                  className={buttonClass("quiet")}
                >
                  নিরাপত্তা / ছেড়ে যান
                </ActionButton>
              </div>

              {selected?.id === chain.id ? (
                <div className="mt-4 rounded-button bg-sage p-4">
                  <h4 className="font-bold text-emerald-deep">চেইন রুম — {chain.name}</h4>
                  <p className="mt-1 text-sm leading-[1.7]">
                    ভোর {chain.reminderTime}-এ একে অপরকে ডাকুন। এখানে সদস্যদের তালিকা বা নম্বর থাকে না
                    — যোগাযোগ হবে আপনাদের নিজেদের মাধ্যমেই, যেমনটা পরিবারে হয়।
                  </p>
                  <label className="mt-3 block">
                    <span className="text-sm font-semibold">
                      মনে করিয়ে দেওয়ার নোট (শুধু এই device-এ)
                    </span>
                    <input
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      maxLength={200}
                      placeholder="যেমন: আব্বুকে আগে ডাকব, তারপর ছোট ভাইকে"
                      className="mt-1 min-h-11 w-full rounded-button border border-border-sage bg-white px-3"
                    />
                  </label>
                  <ActionButton
                    onClick={() => {
                      persist(
                        chains.map((c) =>
                          c.id === chain.id ? { ...c, reminderNote: noteDraft.trim() } : c
                        )
                      );
                      setMessage("নোট সংরক্ষিত হয়েছে — শুধু এই device-এ।");
                    }}
                    className={buttonClass("primary", "mt-3")}
                  >
                    নোট রাখুন
                  </ActionButton>
                </div>
              ) : null}
            </Card>
          ))
        )}
      </section>

      {leaveTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="শৃঙ্খল ছেড়ে যাওয়া"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
        >
          <div className="w-full max-w-md rounded-card bg-white p-6 shadow-card">
            <h2 className="text-lg font-bold text-emerald-deep">
              ‘{leaveTarget.name}’ ছেড়ে যাবেন?
            </h2>
            <p className="mt-2 leading-[1.7]">
              শৃঙ্খলটি এই device থেকে মুছে যাবে। কারো কাছে কোনো তথ্য যায়নি, তাই কাউকে জানানোরও দরকার
              নেই। মন বদলালে আমন্ত্রণ লিংক দিয়ে আবার যোগ দিতে পারবেন।
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ActionButton
                onClick={() => {
                  persist(chains.filter((c) => c.id !== leaveTarget.id));
                  setLeaveTarget(null);
                  setMessage("শৃঙ্খলটি এই device থেকে সরিয়ে দেওয়া হয়েছে।");
                }}
                className={buttonClass("primary")}
              >
                হ্যাঁ, ছেড়ে যাই
              </ActionButton>
              <ActionButton
                onClick={() => setLeaveTarget(null)}
                className={buttonClass("secondary")}
              >
                থাকি
              </ActionButton>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <PendingLink href="/pledge" className={buttonClass("primary")}>
          ৪০ দিনের অঙ্গীকার করুন
        </PendingLink>
        <PendingLink href="/safety" className={buttonClass("secondary")}>
          অভিভাবক নিরাপত্তা নির্দেশিকা
        </PendingLink>
      </div>
    </div>
  );
}
