"use client";

import { useState, useSyncExternalStore } from "react";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";
import { StatusState } from "@/components/ui/StatusState";
import { getOrCreateClientToken } from "@/lib/client-token";
import { toBanglaDigits } from "@/lib/date";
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
 * Wake-Up Chain (Stitch 7._wake_up_chain, HTML-exact section order):
 * header + actions → stat cards → create chain → my active chains →
 * how it works → safety & privacy → dawn inspiration.
 * Device-local chains only: no names of other people, phone numbers or
 * contacts are collected or sent anywhere. The invite link carries just
 * the chain name/type/reminder time. Stat cards show this device's real
 * numbers only — never invented community totals.
 */

const TYPE_ICONS: Record<ChainType, string> = {
  family: "home",
  relatives: "group",
  friends: "diversity_3",
  mosque: "mosque",
};

const TIME_OPTIONS = [
  { value: "04:45", label: "ভোর ৪:৪৫ AM" },
  { value: "05:00", label: "ভোর ৫:০০ AM" },
  { value: "05:15", label: "ভোর ৫:১৫ AM" },
] as const;

const cardClass =
  "rounded-lg border border-border-sage bg-white p-gutter-lg shadow-card sm:p-gutter-xl";
const headingClass = "font-headline text-headline-lg-mobile text-emerald-deep";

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

  async function shareInvite(chain: WakeUpChain) {
    const url = buildChainInviteUrl(origin, chain);
    const text = `${buildWakeUpInviteText(origin)}\nশৃঙ্খল: ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
        return;
      } catch {
        // User cancelled the share sheet; nothing to report.
        return;
      }
    }
    await copyText(text, "আমন্ত্রণের লেখা কপি হয়েছে — যেখানে খুশি পাঠিয়ে দিন।");
  }

  const selected = chains.find((c) => c.id === selectedId) ?? null;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const invite = inviteFromUrl;
  const joinedCount = chains.filter((c) => c.joinedViaInvite).length;
  const nextCallTime = chains.length ? [...chains].map((c) => c.reminderTime).sort()[0] : null;

  const stats = [
    {
      icon: "link",
      label: "আমার সক্রিয় ওয়েক-আপ চেইন (এই device-এ)",
      value: `${toBanglaDigits(chains.length)}টি`,
    },
    {
      icon: "group",
      label: "আমন্ত্রণে যোগ দেওয়া চেইন",
      value: `${toBanglaDigits(joinedCount)}টি`,
    },
    {
      icon: "schedule",
      label: "সবচেয়ে আগের ফজরের ডাকের সময়",
      value: nextCallTime ? `ভোর ${toBanglaDigits(nextCallTime)}` : "এখনো নেই",
    },
    { icon: "shield", label: "নিরাপত্তা ও গোপনীয়তা", value: "১০০% সুরক্ষিত" },
  ];

  return (
    <div className="flex flex-col gap-section-sm">
      {/* Header row: title left, actions right (code.html) */}
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-display text-display-lg-mobile text-emerald-deep lg:text-display-lg">
            ওয়েক-আপ চেইন (Wake-Up Chain)
          </h1>
          <p className="max-w-2xl text-body-lg text-text-muted">
            প্রিয়জনকে ফজরের জন্য জাগিয়ে তোলার ব্যক্তিগত ও আমন্ত্রিত-ভিত্তিক নিরাপদ নেটওয়ার্ক। এখানে কারো
            নাম, মোবাইল নম্বর বা যোগাযোগের তথ্য সংগ্রহ করা হয় না; শৃঙ্খল থাকে শুধু এই device-এ।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <PendingLink href="#create-chain" className={buttonClass("primary")}>
            <Icon name="add_circle" size={18} />+ নতুন চেইন তৈরি করুন
          </PendingLink>
          <PendingLink href="#my-chains" className={buttonClass("secondary")}>
            <Icon name="mark_email_read" size={18} />
            ইনভাইট লিংক প্রিভিউ
          </PendingLink>
        </div>
      </div>

      {message ? <StatusState variant="success" title="হয়ে গেছে" description={message} /> : null}
      {error ? <StatusState variant="error" title="একটু দেখুন" description={error} /> : null}

      {invite && !inviteDismissed ? (
        <section className="rounded-lg border border-border-sage bg-cream p-gutter-lg shadow-card sm:p-gutter-xl">
          <p className="text-label-sm font-semibold tracking-wide text-emerald-hover">
            আমন্ত্রণ এসেছে
          </p>
          <h2 className={`${headingClass} mt-gutter-xs`}>‘{invite.name}’ শৃঙ্খলে যোগ দেবেন?</h2>
          <p className="mt-gutter-xs text-body-md text-text-muted">
            {CHAIN_TYPE_LABELS[invite.type]} · ভোর {toBanglaDigits(invite.reminderTime)}-এ একে অপরকে
            জাগিয়ে তোলার কথা। যোগ দিলে শৃঙ্খলটি শুধু এই device-এ সংরক্ষিত হবে।
          </p>
          <div className="mt-gutter-md flex flex-wrap gap-gutter-sm">
            <ActionButton onClick={acceptInvite} className={buttonClass("primary")}>
              <Icon name="check_circle" size={18} />
              যোগ দিই, ইনশাআল্লাহ
            </ActionButton>
            <ActionButton
              onClick={() => setInviteDismissed(true)}
              className={buttonClass("secondary")}
            >
              এখন নয়
            </ActionButton>
          </div>
        </section>
      ) : null}

      {/* Stat card row — this device's real numbers only */}
      <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col gap-gutter-xs rounded-lg border border-border-sage bg-white p-gutter-lg shadow-card"
          >
            <span className="flex items-center gap-gutter-xs text-label-sm text-text-muted">
              <Icon name={stat.icon} size={16} className="text-emerald-deep" />
              {stat.label}
            </span>
            <span className="font-headline text-headline-lg-mobile text-emerald-deep">
              {stat.value}
            </span>
          </div>
        ))}
      </div>

      {/* Create new chain */}
      <section id="create-chain" aria-labelledby="create-chain-heading" className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 id="create-chain-heading" className={headingClass}>
            নতুন ওয়েক-আপ চেইন তৈরি করুন (Create New Chain)
          </h2>
          <Badge kind="gold">আমন্ত্রণ-ভিত্তিক</Badge>
        </div>
        <label className="mt-gutter-lg block">
          <span className="text-label-lg text-ink">
            চেইনের নাম (যেমন: আমাদের পরিবার, ফজরের সাথীদল)
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder="আমাদের পরিবার"
            className="mt-gutter-xs min-h-11 w-full rounded-md border border-border-sage px-gutter-md text-body-md focus:border-emerald-hover focus:outline-none"
          />
        </label>
        <p className="mt-gutter-lg text-label-lg text-ink">গ্রুপের ধরন</p>
        <div className="mt-gutter-sm grid grid-cols-2 gap-gutter-sm lg:grid-cols-4">
          {(Object.keys(CHAIN_TYPE_LABELS) as ChainType[]).map((key) => (
            <ActionButton
              key={key}
              onClick={() => setType(key)}
              className={buttonClass(type === key ? "primary" : "secondary", "w-full")}
            >
              <Icon name={TYPE_ICONS[key]} size={18} />
              {CHAIN_TYPE_LABELS[key]}
            </ActionButton>
          ))}
        </div>
        <p className="mt-gutter-lg text-label-lg text-ink">ফজরের অ্যালার্ম / ডাক সময়</p>
        <div className="mt-gutter-sm flex flex-wrap gap-gutter-sm">
          {TIME_OPTIONS.map((option) => (
            <ActionButton
              key={option.value}
              onClick={() => setTime(option.value)}
              className={buttonClass(time === option.value ? "primary" : "secondary")}
            >
              <Icon name="schedule" size={18} />
              {option.label}
            </ActionButton>
          ))}
          <label className="flex items-center gap-gutter-sm">
            <span className="text-label-sm text-text-muted">নিজের সময়</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="min-h-11 rounded-md border border-border-sage px-gutter-md text-body-md focus:border-emerald-hover focus:outline-none"
            />
          </label>
        </div>
        <p className="mt-gutter-lg flex gap-gutter-sm rounded-md bg-sage p-gutter-md text-body-md text-ink">
          <Icon name="shield" size={20} className="shrink-0 text-emerald-deep" />
          <span>
            <strong>গোপনীয়তা ও সুরক্ষা নিশ্চয়তা:</strong> ব্যক্তিগত ও আমন্ত্রিত (শুধুমাত্র আপনার পাঠানো লিংকের
            মাধ্যমে যুক্ত হতে পারবে)। শিশুদের জন্য অভিভাবকের তত্ত্বাবধান আবশ্যক (কোনো ফোন নম্বর প্রদর্শিত হবে
            না)।
          </span>
        </p>
        <ActionButton
          onClick={createChain}
          className={buttonClass("primary", "mt-gutter-lg w-full")}
        >
          <Icon name="add_link" size={18} />
          ওয়েক-আপ চেইন তৈরি করুন
        </ActionButton>
        <p className="mt-gutter-sm flex items-center justify-center gap-gutter-xs text-center text-label-sm text-text-muted">
          <Icon name="lock" size={14} />
          কোনো ফোন নম্বর বা ব্যক্তিগত তথ্য কখনোই প্রকাশ করা হয় না।
        </p>
      </section>

      {/* My active chains */}
      <section id="my-chains" aria-label="আমার সক্রিয় ওয়েক-আপ চেইনসমূহ" className="space-y-gutter-md">
        <h2 className={headingClass}>আমার সক্রিয় ওয়েক-আপ চেইনসমূহ (My Active Chains)</h2>
        {chains.length === 0 ? (
          <div className="rounded-lg border border-border-sage bg-sage p-gutter-lg shadow-card sm:p-gutter-xl">
            <p className="flex gap-gutter-sm text-body-md text-ink">
              <Icon name="wb_twilight" size={20} className="shrink-0 text-emerald-deep" />
              এখনো কোনো শৃঙ্খল নেই। পরিবারের জন্য একটা বানিয়ে ফেলুন — বাবা-মাকে ফজরে ডাকাটাও সদকা।
            </p>
          </div>
        ) : (
          chains.map((chain) => (
            <article key={chain.id} className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h3 className="font-headline text-headline-md text-emerald-deep">{chain.name}</h3>
                <Badge kind="verified">
                  সক্রিয় • {CHAIN_TYPE_LABELS[chain.type]} • ভোর {toBanglaDigits(chain.reminderTime)}
                </Badge>
              </div>
              <p className="mt-gutter-sm flex items-center gap-gutter-xs text-body-md text-text-muted">
                <Icon name="person" size={18} className="text-emerald-deep" />
                <Icon name="person" size={18} className="text-emerald-deep" />
                <Icon name="person" size={18} className="text-emerald-deep" />
                সদস্যদের তালিকা বা নম্বর এখানে থাকে না — যোগাযোগ আপনাদের নিজেদের মাধ্যমেই।
              </p>
              {chain.reminderNote ? (
                <p className="mt-gutter-sm flex items-center gap-gutter-xs text-body-md text-ink">
                  <Icon name="tune" size={18} className="text-emerald-deep" />
                  মনে করিয়ে দেওয়া: {chain.reminderNote}
                </p>
              ) : null}
              <p className="mt-gutter-md text-label-lg text-ink">
                আমন্ত্রণ লিংক (শুধুমাত্র আমন্ত্রিতদের জন্য):
              </p>
              <p className="mt-gutter-xs break-all rounded-md bg-sage p-gutter-md text-body-md text-text-muted">
                {buildChainInviteUrl(origin, chain)}
              </p>
              <div className="mt-gutter-md flex flex-wrap gap-gutter-sm">
                <ActionButton
                  onClick={() =>
                    copyText(buildChainInviteUrl(origin, chain), "আমন্ত্রণ লিংক কপি হয়েছে।")
                  }
                  className={buttonClass("secondary")}
                >
                  <Icon name="content_copy" size={18} />
                  কপি করুন
                </ActionButton>
                <PendingLink
                  href={`https://wa.me/?text=${encodeURIComponent(`${buildWakeUpInviteText(origin)}\nশৃঙ্খল: ${buildChainInviteUrl(origin, chain)}`)}`}
                  className={buttonClass("gold")}
                >
                  <Icon name="share" size={18} />
                  WhatsApp-এ শেয়ার করুন
                </PendingLink>
                <ActionButton
                  onClick={() => shareInvite(chain)}
                  className={buttonClass("secondary")}
                >
                  <Icon name="send" size={18} />
                  শেয়ার করুন
                </ActionButton>
                <ActionButton
                  onClick={() => {
                    setSelectedId(chain.id);
                    setNoteDraft(chain.reminderNote);
                  }}
                  className={buttonClass("primary")}
                >
                  <Icon name="meeting_room" size={18} />
                  চেইন রুমে প্রবেশ করুন
                </ActionButton>
                <ActionButton
                  onClick={() => {
                    setSelectedId(chain.id);
                    setNoteDraft(chain.reminderNote);
                  }}
                  className={buttonClass("secondary")}
                >
                  <Icon name="tune" size={18} />
                  রিমাইন্ডার
                </ActionButton>
                <ActionButton
                  onClick={() => setLeaveTarget(chain)}
                  className={buttonClass("quiet")}
                >
                  <Icon name="shield" size={18} />
                  নিরাপত্তা / ছেড়ে যান
                </ActionButton>
              </div>

              {selected?.id === chain.id ? (
                <div className="mt-gutter-lg rounded-md bg-sage p-gutter-lg">
                  <h4 className="flex items-center gap-gutter-xs font-headline text-headline-md text-emerald-deep">
                    <Icon name="meeting_room" size={20} />
                    চেইন রুম — {chain.name}
                  </h4>
                  <p className="mt-gutter-xs text-body-md text-ink">
                    ভোর {toBanglaDigits(chain.reminderTime)}-এ একে অপরকে ডাকুন। এখানে সদস্যদের তালিকা
                    বা নম্বর থাকে না — যোগাযোগ হবে আপনাদের নিজেদের মাধ্যমেই, যেমনটা পরিবারে হয়।
                  </p>
                  <label className="mt-gutter-md block">
                    <span className="text-label-lg text-ink">
                      মনে করিয়ে দেওয়ার নোট (শুধু এই device-এ)
                    </span>
                    <input
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      maxLength={200}
                      placeholder="যেমন: আব্বুকে আগে ডাকব, তারপর ছোট ভাইকে"
                      className="mt-gutter-xs min-h-11 w-full rounded-md border border-border-sage bg-white px-gutter-md text-body-md focus:border-emerald-hover focus:outline-none"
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
                    className={buttonClass("primary", "mt-gutter-md")}
                  >
                    <Icon name="check_circle" size={18} />
                    নোট রাখুন
                  </ActionButton>
                </div>
              ) : null}
            </article>
          ))
        )}
      </section>

      {/* How it works — 4 steps */}
      <section aria-labelledby="how-heading" className="space-y-gutter-md">
        <h2 id="how-heading" className={headingClass}>
          ওয়েক-আপ চেইন কীভাবে কাজ করে?
        </h2>
        <div className="grid gap-gutter-md sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: "link",
              title: "১. চেইন তৈরি করুন",
              body: "নাম ও ধরন দিয়ে একটি ব্যক্তিগত গ্রুপ খুলুন।",
            },
            {
              icon: "share",
              title: "২. লিংক শেয়ার করুন",
              body: "শুধুমাত্র বিশ্বস্ত পরিবার বা বন্ধুদের যোগদানের লিংক পাঠান।",
            },
            {
              icon: "notifications_active",
              title: "৩. ফজরের ডাক",
              body: "সকালে নিজে জেগে চেইনের অন্যদের জাগিয়ে তুলুন।",
            },
            {
              icon: "check_circle",
              title: "৪. উপস্থিতি নিশ্চিত",
              body: "সবাই নামাজে অংশ নিয়েছেন কি না খোঁজ নিন — কাউকে লজ্জা নয়, শুধু উৎসাহ আর দোয়া।",
            },
          ].map((step) => (
            <div
              key={step.title}
              className="rounded-lg border border-border-sage bg-white p-gutter-lg shadow-card"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-md bg-sage text-emerald-deep">
                <Icon name={step.icon} size={22} />
              </span>
              <h3 className="mt-gutter-md font-headline text-headline-md text-emerald-deep">
                {step.title}
              </h3>
              <p className="mt-gutter-xs text-body-md text-text-muted">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Safety & privacy guidelines */}
      <section aria-labelledby="wake-safety-heading" className={cardClass}>
        <h2 id="wake-safety-heading" className={`${headingClass} flex items-center gap-gutter-sm`}>
          <Icon name="verified_user" size={24} />
          নিরাপত্তা ও গোপনীয়তা নির্দেশিকা
        </h2>
        <ul className="mt-gutter-lg space-y-gutter-md">
          {[
            {
              icon: "lock",
              title: "ফোন নম্বর গোপন:",
              body: "কোনো সদস্যের ফোন নম্বর বা ব্যক্তিগত তথ্য প্রকাশ পায় না।",
            },
            {
              icon: "shield",
              title: "কোনো পাবলিক উন্মুক্ত গ্রুপ নয়:",
              body: "শুধুমাত্র আমন্ত্রণ লিংকের মাধ্যমে চেইনে ঢোকা সম্ভব।",
            },
            {
              icon: "family_restroom",
              title: "শিশু সুরক্ষা:",
              body: "শিশুদের অংশগ্রহণ অভিভাবকের সরাসরি তত্ত্বাবধানে বাধ্যতামূলক।",
            },
          ].map((item) => (
            <li key={item.title} className="flex gap-gutter-md">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-sage text-emerald-deep">
                <Icon name={item.icon} size={22} />
              </span>
              <p className="text-body-md text-ink">
                <strong>{item.title}</strong> {item.body}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Dawn inspiration */}
      <section className="rounded-lg border border-border-sage bg-cream p-gutter-lg shadow-card sm:p-gutter-xl">
        <h2 className={`${headingClass} flex items-center gap-gutter-sm`}>
          <Icon name="wb_twilight" size={24} />
          আজকের ভোরের অনুপ্রেরণা
        </h2>
        <p className="mt-gutter-sm text-body-lg text-ink">
          রাসূলুল্লাহ (সা.) বলেছেন: “যে ব্যক্তি ফজরের সালাত আদায় করল, সে আল্লাহর জিম্মায় (নিরাপত্তায়) রইল।”
          — সহীহ মুসলিম
        </p>
        <div className="mt-gutter-lg flex flex-wrap gap-gutter-sm">
          <PendingLink href="/pledge" className={buttonClass("primary")}>
            <Icon name="event_available" size={18} />
            ৪০ দিনের অঙ্গীকার করুন
          </PendingLink>
          <PendingLink href="/safety" className={buttonClass("secondary")}>
            <Icon name="verified_user" size={18} />
            অভিভাবক নিরাপত্তা নির্দেশিকা
          </PendingLink>
        </div>
      </section>

      {leaveTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="শৃঙ্খল ছেড়ে যাওয়া"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-gutter-lg sm:items-center"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-gutter-xl shadow-card">
            <h2 className="flex items-center gap-gutter-sm font-headline text-headline-md text-emerald-deep">
              <Icon name="shield" size={22} />‘{leaveTarget.name}’ ছেড়ে যাবেন?
            </h2>
            <p className="mt-gutter-sm text-body-md text-ink">
              শৃঙ্খলটি এই device থেকে মুছে যাবে। কারো কাছে কোনো তথ্য যায়নি, তাই কাউকে জানানোরও দরকার
              নেই। মন বদলালে আমন্ত্রণ লিংক দিয়ে আবার যোগ দিতে পারবেন।
            </p>
            <div className="mt-gutter-lg flex flex-wrap gap-gutter-sm">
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
    </div>
  );
}
