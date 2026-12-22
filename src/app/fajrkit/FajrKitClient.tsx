"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StatusState } from "@/components/ui/StatusState";
import { ActionButton, PendingLink } from "@/components/ui/PendingButton";
import { COLORS, downloadCanvas, drawWrappedText, font } from "@/lib/canvas";
import { DISTRICTS } from "@/lib/districts";
import { formatDateBn, toBanglaDigits } from "@/lib/date";
import { districtNameBn } from "@/lib/districts";
import { buttonClass, Card } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";
import {
  BANNER_H,
  BANNER_W,
  drawNotice,
  drawSocialBanner,
  NOTICE_H,
  NOTICE_W,
  type BannerForm,
  type NoticeForm,
} from "@/lib/fajrkit-assets";

const POSTER_W = 1080;
const POSTER_H = 1350;
const SHEET_ROWS = 30;

type Form = {
  mosqueName: string;
  district: string;
  upazila: string;
  startDate: string;
  fajrTime: string;
  campaignDays: number;
  note: string;
};

function drawPoster(canvas: HTMLCanvasElement, form: Form) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = COLORS.deep;
  ctx.fillRect(0, 0, POSTER_W, POSTER_H);
  ctx.fillStyle = COLORS.amber;
  ctx.fillRect(0, 0, POSTER_W, 18);
  ctx.fillRect(0, POSTER_H - 18, POSTER_W, 18);

  const cx = POSTER_W / 2;
  ctx.fillStyle = COLORS.amberSoft;
  ctx.font = font(600, 44);
  ctx.textAlign = "center";
  ctx.fillText("রিজালুল ফজর ক্যাম্পেইন", cx, 130);

  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 84);
  let y = drawWrappedText(ctx, form.mosqueName || "আপনার মসজিদের নাম", cx, 260, 920, 110);

  const place = [form.upazila, districtNameBn(form.district)].filter(Boolean).join(", ");
  if (place) {
    ctx.font = font(500, 46);
    ctx.fillStyle = COLORS.amberSoft;
    y = drawWrappedText(ctx, place, cx, y + 20, 920, 64);
  }

  y += 40;
  ctx.fillStyle = COLORS.teal;
  ctx.beginPath();
  ctx.roundRect(90, y, POSTER_W - 180, 300, 32);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 64);
  ctx.fillText(`${toBanglaDigits(form.campaignDays)} দিনের ফজর চ্যালেঞ্জ`, cx, y + 105);
  ctx.font = font(500, 48);
  if (form.startDate) ctx.fillText(`শুরু: ${formatDateBn(form.startDate)}`, cx, y + 185);
  if (form.fajrTime) ctx.fillText(`ফজরের জামাত: ${form.fajrTime}`, cx, y + 255);
  y += 360;

  if (form.note) {
    ctx.fillStyle = COLORS.amberSoft;
    ctx.font = font(600, 48);
    y = drawWrappedText(ctx, form.note, cx, y + 30, 900, 68);
  }

  // Mandatory safety lines — always on the poster.
  ctx.fillStyle = "#ffffff";
  ctx.font = font(600, 44);
  ctx.fillText("ছোট শিশুদের অভিভাবকের সঙ্গে আনুন", cx, POSTER_H - 190);
  ctx.fillText("এশার পরপরই ঘুমানোর অভ্যাস গড়ুন", cx, POSTER_H - 120);
  ctx.fillStyle = COLORS.amberSoft;
  ctx.font = font(500, 36);
  ctx.fillText("রিজালুল ফজর · বিনামূল্যে · অরাজনৈতিক", cx, POSTER_H - 60);
}

const inputClass =
  "min-h-11 w-full rounded-xl border border-border-sage bg-white px-4 py-2 focus:border-emerald-hover focus:outline-none";
const labelClass = "block text-sm font-semibold text-ink";

const TOOLS = [
  {
    href: "#poster",
    icon: "campaign",
    tileClass: "bg-emerald-deep text-white",
    title: "‘ফজরের ডাকে জাগো’ পোস্টার",
    detail: "মসজিদের নোটিশ বোর্ড ও দেয়ালে লাগানোর জন্য A3/A4 পোস্টার।",
    cta: "প্রিভিউ ও ডাউনলোড",
    ctaIcon: "visibility",
  },
  {
    href: "#notice",
    icon: "article",
    tileClass: "border border-gold bg-cream text-emerald-deep",
    title: "৪০ দিনের ফজর মসজিদ নোটিশ",
    detail: "মসজিদের আনুষ্ঠানিক বিজ্ঞপ্তি ও আমন্ত্রণপত্র ফরমা।",
    cta: "কাস্টম নোটিশ এডিটর",
    ctaIcon: "edit_document",
  },
  {
    href: "#sheet",
    icon: "fact_check",
    tileClass: "border border-border-sage bg-sage text-emerald-deep",
    title: "উপস্থিতি ট্র্যাকিং শিট",
    detail: "মুসল্লিদের ৪০ দিনের উপস্থিতি লিপিবদ্ধ করার প্রিন্টযোগ্য শিট।",
    cta: "ডাউনলোড (PDF)",
    ctaIcon: "download",
  },
  {
    href: "#banner",
    icon: "share",
    tileClass: "border border-verified-border bg-verified-bg text-emerald-deep",
    title: "সোশ্যাল মিডিয়া শেয়ার কার্ড",
    detail: "হোয়াটসঅ্যাপ ও ফেসবুকে প্রচারের জন্য ডিজিটাল কার্ড।",
    cta: "কার্ড মেকার খুলুন",
    ctaIcon: "palette",
  },
] as const;

export function FajrKitClient({ initialMosqueName = "" }: { initialMosqueName?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const noticeRef = useRef<HTMLCanvasElement>(null);
  const bannerRef = useRef<HTMLCanvasElement>(null);
  const [notice, setNotice] = useState<NoticeForm>({
    mosqueName: initialMosqueName,
    headline: "৪০ দিনের ফজর ক্যাম্পেইন শুরু হচ্ছে",
    body: "শিশু-কিশোররা অভিভাবকের সঙ্গে ফজরের জামাতে আসবে, ইনশাআল্লাহ।",
    fajrTime: "",
    startText: "",
  });
  const [banner, setBanner] = useState<BannerForm>({
    mosqueName: initialMosqueName,
    headline: "ফজরের ডাকে জাগো",
    subline: "৪০ দিনের ফজর ক্যাম্পেইন",
    fajrTime: "",
  });
  const [form, setForm] = useState<Form>({
    mosqueName: initialMosqueName,
    district: "dhaka",
    upazila: "",
    startDate: "",
    fajrTime: "",
    campaignDays: 40,
    note: "",
  });

  const redraw = useCallback(() => {
    if (canvasRef.current) drawPoster(canvasRef.current, form);
  }, [form]);

  useEffect(() => {
    redraw();
    // Redraw once the Bengali webfont is ready so canvas text uses it.
    document.fonts?.ready.then(redraw).catch(() => undefined);
  }, [redraw]);

  useEffect(() => {
    const draw = () => {
      if (noticeRef.current) drawNotice(noticeRef.current, notice);
      if (bannerRef.current) drawSocialBanner(bannerRef.current, banner);
    };
    draw();
    document.fonts?.ready.then(draw).catch(() => undefined);
  }, [notice, banner]);

  const update = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const days = Math.min(90, Math.max(1, form.campaignDays || 40));

  return (
    <div className="space-y-8">
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-emerald-deep">ফজরকিট (FajrKit)</h1>
          <p className="leading-[1.7] text-text-muted">
            মসজিদ ও সমাজের জন্য প্রয়োজনীয় প্রচার ও সচেতনতামূলক প্রিন্টযোগ্য উপকরণ — তথ্য বসালেই তৈরি। সবকিছু
            আপনার ফোন/ব্রাউজারেই তৈরি হয়, কোনো তথ্য সার্ভারে পাঠানো হয় না। নিরাপত্তার নির্দেশনা পোস্টারে
            সবসময় থাকবে, আলহামদুলিল্লাহ।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PendingLink href="#notice" className={buttonClass("secondary")}>
            <Icon name="visibility" size={18} /> প্রিভিউ ওয়ার্কার
          </PendingLink>
          <PendingLink href="#printing-guide" className={buttonClass("secondary", "bg-cream")}>
            <Icon name="menu_book" size={18} /> প্রিন্টিং ও ব্যবহার নির্দেশিকা
          </PendingLink>
        </div>
      </div>

      <nav aria-label="FajrKit উপকরণ" className="no-print grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((tool) => (
          <Card key={tool.href} className="flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className={`rounded-xl p-5 text-center ${tool.tileClass}`}>
                <Icon name={tool.icon} size={32} filled />
                <h2 className="pt-1 font-bold">{tool.title}</h2>
              </div>
              <p className="text-sm leading-[1.7] text-text-muted">{tool.detail}</p>
            </div>
            <PendingLink href={tool.href} className={buttonClass("primary", "w-full")}>
              <Icon name={tool.ctaIcon} size={18} /> {tool.cta}
            </PendingLink>
          </Card>
        ))}
      </nav>

      <section id="notice" aria-label="কাস্টম নোটিশ এডিটর" className="no-print scroll-mt-24">
        <Card tone="cream" className="grid gap-8 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <p className="flex items-center gap-1 text-xs font-semibold tracking-wide text-emerald-hover">
                <Icon name="edit_document" size={16} /> নিজের ভাষায়
              </p>
              <h2 className="flex items-center gap-2 text-xl font-bold text-emerald-deep sm:text-2xl">
                <Icon name="article" size={26} /> কাস্টম নোটিশ জেনারেটর (Custom Notice Editor)
              </h2>
              <p className="mt-1 text-sm leading-[1.7] text-text-muted">
                আপনার মসজিদের নাম ও ফজরের সময় লিখুন — তাৎক্ষণিক প্রিন্টযোগ্য প্রিভিউ তৈরি হবে।
              </p>
            </div>
            <div>
              <label htmlFor="noticeMosque" className={`${labelClass} flex items-center gap-1`}>
                <Icon name="mosque" size={18} className="text-emerald-deep" /> মসজিদের নাম
              </label>
              <input
                id="noticeMosque"
                className={inputClass}
                maxLength={120}
                value={notice.mosqueName}
                onChange={(e) => setNotice({ ...notice, mosqueName: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="noticeHeadline" className={labelClass}>
                শিরোনাম
              </label>
              <input
                id="noticeHeadline"
                className={inputClass}
                maxLength={120}
                value={notice.headline}
                onChange={(e) => setNotice({ ...notice, headline: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="noticeBody" className={labelClass}>
                বিস্তারিত
              </label>
              <textarea
                id="noticeBody"
                className={inputClass}
                rows={3}
                maxLength={300}
                value={notice.body}
                onChange={(e) => setNotice({ ...notice, body: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="noticeStart" className={labelClass}>
                  শুরুর তারিখ (লেখা)
                </label>
                <input
                  id="noticeStart"
                  className={inputClass}
                  maxLength={60}
                  value={notice.startText}
                  placeholder="যেমন: আগামী শুক্রবার"
                  onChange={(e) => setNotice({ ...notice, startText: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="noticeTime" className={`${labelClass} flex items-center gap-1`}>
                  <Icon name="schedule" size={18} className="text-emerald-deep" /> ফজর জামাতের সময়
                </label>
                <input
                  id="noticeTime"
                  className={inputClass}
                  maxLength={20}
                  value={notice.fajrTime}
                  placeholder="যেমন: ভোর ৫:১৫"
                  onChange={(e) => setNotice({ ...notice, fajrTime: e.target.value })}
                />
              </div>
            </div>
            <ActionButton
              disabled={!notice.mosqueName}
              onClick={() =>
                noticeRef.current && downloadCanvas(noticeRef.current, "rijalul-fajr-notice.png")
              }
              className={buttonClass("gold", "w-full")}
            >
              <Icon name="download" size={20} /> কাস্টম নোটিশ ডাউনলোড (PNG)
            </ActionButton>
          </div>
          <div className="space-y-2">
            <p className="flex items-center gap-1 text-sm font-semibold text-emerald-deep">
              <Icon name="visibility" size={18} /> নোটিশ প্রিভিউ
            </p>
            <canvas
              ref={noticeRef}
              width={NOTICE_W}
              height={NOTICE_H}
              className="w-full rounded-card border border-border-sage"
              aria-label="নোটিশের প্রিভিউ"
            />
          </div>
        </Card>
      </section>

      <section id="poster" aria-label="পোস্টার" className="no-print scroll-mt-24">
        <h2 className="flex items-center gap-2 text-2xl font-bold text-emerald-deep">
          <Icon name="campaign" size={28} /> ‘ফজরের ডাকে জাগো’ পোস্টার
        </h2>
        <p className="mt-1 leading-[1.7] text-text-muted">
          মসজিদের নোটিশ বোর্ড ও দেয়ালে লাগানোর জন্য A3/A4 পোস্টার।
        </p>
        <div className="mt-4 grid gap-8 md:grid-cols-2">
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <div>
              <label htmlFor="mosqueName" className={labelClass}>
                মসজিদের নাম *
              </label>
              <input
                id="mosqueName"
                className={inputClass}
                value={form.mosqueName}
                maxLength={120}
                onChange={(e) => update("mosqueName", e.target.value)}
                placeholder="যেমন: বাইতুল মোকাররম জামে মসজিদ"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="district" className={labelClass}>
                  জেলা
                </label>
                <select
                  id="district"
                  className={inputClass}
                  value={form.district}
                  onChange={(e) => update("district", e.target.value)}
                >
                  {DISTRICTS.map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.nameBn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="upazila" className={labelClass}>
                  উপজেলা/থানা
                </label>
                <input
                  id="upazila"
                  className={inputClass}
                  value={form.upazila}
                  maxLength={60}
                  onChange={(e) => update("upazila", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="startDate" className={labelClass}>
                  ক্যাম্পেইন শুরুর তারিখ
                </label>
                <input
                  id="startDate"
                  type="date"
                  className={inputClass}
                  value={form.startDate}
                  onChange={(e) => update("startDate", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="fajrTime" className={labelClass}>
                  ফজরের জামাতের সময়
                </label>
                <input
                  id="fajrTime"
                  className={inputClass}
                  value={form.fajrTime}
                  maxLength={20}
                  onChange={(e) => update("fajrTime", e.target.value)}
                  placeholder="যেমন: ভোর ৫:৩০"
                />
              </div>
            </div>
            <div>
              <label htmlFor="campaignDays" className={labelClass}>
                ক্যাম্পেইনের দিন (১–৯০)
              </label>
              <input
                id="campaignDays"
                type="number"
                min={1}
                max={90}
                className={inputClass}
                value={form.campaignDays}
                onChange={(e) => update("campaignDays", Number(e.target.value))}
              />
            </div>
            <div>
              <label htmlFor="note" className={labelClass}>
                পুরস্কার/নাশতার নোট (ঐচ্ছিক)
              </label>
              <input
                id="note"
                className={inputClass}
                value={form.note}
                maxLength={120}
                onChange={(e) => update("note", e.target.value)}
                placeholder="যেমন: প্রতিদিন নাশতার ব্যবস্থা থাকবে"
              />
            </div>
            {!form.mosqueName ? (
              <StatusState
                variant="empty"
                title="মসজিদের নাম লিখলেই পোস্টার সম্পূর্ণ হবে"
                description="নাম লিখলে ডাউনলোড বোতাম চালু হবে।"
              />
            ) : null}
          </form>

          <div className="space-y-4">
            <p className="flex items-center gap-1 text-sm font-semibold text-emerald-deep">
              <Icon name="visibility" size={18} /> পোস্টার প্রিভিউ
            </p>
            <canvas
              ref={canvasRef}
              width={POSTER_W}
              height={POSTER_H}
              className="w-full rounded-2xl border border-emerald-100 shadow-sm"
              aria-label="পোস্টারের প্রিভিউ"
            />
            <ActionButton
              disabled={!form.mosqueName}
              onClick={() =>
                canvasRef.current && downloadCanvas(canvasRef.current, "rijalul-fajr-poster.png")
              }
              className={buttonClass("primary", "w-full")}
            >
              <Icon name="download" size={20} /> পোস্টার ডাউনলোড করুন (PNG)
            </ActionButton>
          </div>
        </div>
      </section>

      <section id="sheet" aria-label="হাজিরা শিট" className="scroll-mt-24 space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-emerald-deep">
            <Icon name="fact_check" size={28} /> উপস্থিতি ট্র্যাকিং শিট — {toBanglaDigits(days)} দিনের
            হাজিরা শিট
          </h2>
          <ActionButton onClick={() => window.print()} className={buttonClass("gold")}>
            <Icon name="print" size={20} /> প্রিন্ট করুন / PDF সেভ করুন
          </ActionButton>
        </div>
        <p className="no-print flex items-start gap-1 text-sm leading-[1.7] text-text-muted">
          <Icon name="shield" size={18} className="mt-0.5 shrink-0 text-emerald-deep" />
          নামের ঘর খালি রাখা হয়েছে — হাতে লিখে পূরণ করুন। শিশুদের ফোন নম্বর বা ঠিকানা এই শিটে লিখবেন না।
        </p>
        <div className="print-sheet overflow-x-auto rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
          <h3 className="text-center text-lg font-bold text-slate-950">
            {form.mosqueName || "মসজিদের নাম"} — রিজালুল ফজর হাজিরা শিট
          </h3>
          <p className="mb-3 text-center text-sm text-slate-700">
            {[form.upazila, districtNameBn(form.district)].filter(Boolean).join(", ")}
            {form.startDate ? ` · শুরু: ${formatDateBn(form.startDate)}` : ""}
            {form.fajrTime ? ` · ফজরের জামাত: ${form.fajrTime}` : ""}
          </p>
          <table className="w-full border-collapse text-center text-xs">
            <thead>
              <tr>
                <th className="border border-slate-300 px-1 py-1">ক্রম</th>
                <th className="min-w-36 border border-slate-300 px-2 py-1 text-left">নাম</th>
                {Array.from({ length: days }, (_, i) => (
                  <th key={i} className="border border-slate-300 px-0.5 py-1">
                    {toBanglaDigits(i + 1)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: SHEET_ROWS }, (_, row) => (
                <tr key={row} className="h-7">
                  <td className="border border-slate-300">{toBanglaDigits(row + 1)}</td>
                  <td className="border border-slate-300" />
                  {Array.from({ length: days }, (_, col) => (
                    <td key={col} className="border border-slate-300" />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-center text-sm font-medium text-slate-950">
            ছোট শিশুদের অভিভাবকের সঙ্গে আনুন · এশার পরপরই ঘুমানোর অভ্যাস গড়ুন
          </p>
        </div>
      </section>

      <section id="banner" aria-label="সোশ্যাল মিডিয়া ব্যানার" className="no-print scroll-mt-24">
        <Card className="grid gap-8 md:grid-cols-2">
          <div className="space-y-4">
            <div>
              <p className="flex items-center gap-1 text-xs font-semibold tracking-wide text-emerald-hover">
                <Icon name="palette" size={16} /> শেয়ার করুন
              </p>
              <h2 className="flex items-center gap-2 text-xl font-bold text-emerald-deep sm:text-2xl">
                <Icon name="share" size={26} /> সোশ্যাল মিডিয়া শেয়ার কার্ড
              </h2>
              <p className="mt-1 text-sm leading-[1.7] text-text-muted">
                হোয়াটসঅ্যাপ ও ফেসবুকে প্রচারের জন্য ডিজিটাল কার্ড — আপনজনদেরও ডাকুন, সওয়াবের ভাগ হোক সবার।
              </p>
            </div>
            <div>
              <label htmlFor="bannerHeadline" className={labelClass}>
                শিরোনাম
              </label>
              <input
                id="bannerHeadline"
                className={inputClass}
                maxLength={80}
                value={banner.headline}
                onChange={(e) => setBanner({ ...banner, headline: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="bannerSub" className={labelClass}>
                উপ-শিরোনাম
              </label>
              <input
                id="bannerSub"
                className={inputClass}
                maxLength={80}
                value={banner.subline}
                onChange={(e) => setBanner({ ...banner, subline: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bannerMosque" className={labelClass}>
                  মসজিদের নাম
                </label>
                <input
                  id="bannerMosque"
                  className={inputClass}
                  maxLength={120}
                  value={banner.mosqueName}
                  onChange={(e) => setBanner({ ...banner, mosqueName: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="bannerTime" className={labelClass}>
                  জামাতের সময়
                </label>
                <input
                  id="bannerTime"
                  className={inputClass}
                  maxLength={20}
                  value={banner.fajrTime}
                  placeholder="যেমন: ভোর ৫:১৫"
                  onChange={(e) => setBanner({ ...banner, fajrTime: e.target.value })}
                />
              </div>
            </div>
            <ActionButton
              onClick={() =>
                bannerRef.current && downloadCanvas(bannerRef.current, "rijalul-fajr-banner.png")
              }
              className={buttonClass("primary", "w-full")}
            >
              <Icon name="download" size={20} /> কার্ড ডাউনলোড করুন (PNG)
            </ActionButton>
          </div>
          <div className="space-y-2 self-center">
            <p className="flex items-center gap-1 text-sm font-semibold text-emerald-deep">
              <Icon name="visibility" size={18} /> কার্ড প্রিভিউ
            </p>
            <canvas
              ref={bannerRef}
              width={BANNER_W}
              height={BANNER_H}
              className="w-full self-center rounded-card border border-border-sage"
              aria-label="ব্যানারের প্রিভিউ"
            />
          </div>
        </Card>
      </section>

      <section id="printing-guide" aria-label="প্রিন্টিং নির্দেশিকা" className="no-print scroll-mt-24">
        <Card tone="sage">
          <div>
            <p className="flex items-center gap-1 text-xs font-semibold tracking-wide text-emerald-hover">
              <Icon name="print" size={16} /> ছাপার আগে
            </p>
            <h2 className="flex items-center gap-2 text-xl font-bold text-emerald-deep sm:text-2xl">
              <Icon name="menu_book" size={26} /> প্রিন্টিং ও ব্যবহার নির্দেশিকা
            </h2>
          </div>
          <ol className="mt-3 list-decimal space-y-2 pl-5 leading-[1.7] text-ink">
            <li>পোস্টার ও নোটিশ A4 সাইজে রঙিন প্রিন্ট করলে সবচেয়ে ভালো দেখায়; বড় দেয়ালের জন্য A3।</li>
            <li>হাজিরা শিট প্রিন্টের সময় কাগজ আড়াআড়ি (landscape) রাখুন, মার্জিন কমিয়ে দিন।</li>
            <li>পোস্টার মসজিদের নোটিশ বোর্ড ও প্রবেশপথে লাগান — শিশুদের চোখের উচ্চতায় হলে আরও ভালো।</li>
            <li>হাজিরা শিটে শিশুর ফোন নম্বর বা বাসার ঠিকানা কখনো লিখবেন না; নামটাই যথেষ্ট।</li>
            <li>ব্যানার ছবিটি হোয়াটসঅ্যাপ গ্রুপ ও ফেসবুক পেজে শেয়ার করুন, সঙ্গে মসজিদের নাম লিখে দিন।</li>
          </ol>
        </Card>
      </section>
    </div>
  );
}
