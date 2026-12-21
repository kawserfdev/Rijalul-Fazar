"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StatusState } from "@/components/ui/StatusState";
import { COLORS, downloadCanvas, drawWrappedText, font } from "@/lib/canvas";
import { DISTRICTS } from "@/lib/districts";
import { formatDateBn, toBanglaDigits } from "@/lib/date";
import { districtNameBn } from "@/lib/districts";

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
  "min-h-11 w-full rounded-xl border border-emerald-100 bg-white px-4 py-2 focus:border-emerald-700 focus:outline-none";
const labelClass = "block text-sm font-semibold text-slate-950";

export function FajrKitClient({ initialMosqueName = "" }: { initialMosqueName?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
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

  const update = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const days = Math.min(90, Math.max(1, form.campaignDays || 40));

  return (
    <div className="space-y-8">
      <div className="no-print space-y-2">
        <h1 className="text-3xl font-bold text-slate-950">FajrKit — পোস্টার ও হাজিরা শিট</h1>
        <p className="text-slate-700">
          তথ্য বসালেই পোস্টার তৈরি। সবকিছু আপনার ফোন/ব্রাউজারেই তৈরি হয় — কোনো তথ্য সার্ভারে পাঠানো হয় না।
          নিরাপত্তার নির্দেশনা দুটি পোস্টারে সবসময় থাকবে।
        </p>
      </div>

      <div className="no-print grid gap-8 md:grid-cols-2">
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
          <canvas
            ref={canvasRef}
            width={POSTER_W}
            height={POSTER_H}
            className="w-full rounded-2xl border border-emerald-100 shadow-sm"
            aria-label="পোস্টারের প্রিভিউ"
          />
          <button
            type="button"
            disabled={!form.mosqueName}
            onClick={() =>
              canvasRef.current && downloadCanvas(canvasRef.current, "rijalul-fajr-poster.png")
            }
            className="min-h-11 w-full rounded-xl bg-emerald-800 px-5 font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            পোস্টার ডাউনলোড করুন (PNG)
          </button>
        </div>
      </div>

      <section aria-label="হাজিরা শিট" className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-slate-950">
            {toBanglaDigits(days)} দিনের হাজিরা শিট
          </h2>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-11 rounded-xl bg-amber-600 px-5 font-semibold text-white hover:opacity-90"
          >
            প্রিন্ট করুন / PDF সেভ করুন
          </button>
        </div>
        <p className="no-print text-sm text-slate-700">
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
    </div>
  );
}
