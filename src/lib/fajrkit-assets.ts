import { drawWrappedText, font } from "@/lib/canvas";

/**
 * FajrKit notice + social banner drawing (Module 7). Client-side only:
 * nothing typed here leaves the browser. Colours follow the design
 * foundation — deep emerald, warm gold, cream paper.
 */

export const NOTICE_W = 1080;
export const NOTICE_H = 1350;
export const BANNER_W = 1200;
export const BANNER_H = 630;

const EMERALD = "#0b532c";
const EMERALD_SOFT = "#13753e";
const GOLD = "#d4af37";
const CREAM = "#faf8f2";
const SAGE = "#f0f7f2";
const INK = "#1c1c1c";

export type NoticeForm = {
  mosqueName: string;
  headline: string;
  body: string;
  fajrTime: string;
  startText: string;
};

export function drawNotice(canvas: HTMLCanvasElement, form: NoticeForm) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cx = NOTICE_W / 2;
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, NOTICE_W, NOTICE_H);
  ctx.strokeStyle = EMERALD;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(36, 36, NOTICE_W - 72, NOTICE_H - 72, 36);
  ctx.stroke();

  ctx.fillStyle = EMERALD;
  ctx.beginPath();
  ctx.roundRect(cx - 300, 90, 600, 72, 36);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = font(600, 40);
  ctx.textAlign = "center";
  ctx.fillText("বিসমিল্লাহির রাহমানির রাহিম", cx, 138);

  ctx.fillStyle = EMERALD;
  ctx.font = font(700, 72);
  let y = drawWrappedText(ctx, form.mosqueName || "আপনার মসজিদের নাম", cx, 290, 900, 96);

  ctx.fillStyle = INK;
  ctx.font = font(700, 58);
  y = drawWrappedText(ctx, form.headline || "৪০ দিনের ফজর ক্যাম্পেইন শুরু হচ্ছে", cx, y + 50, 880, 78);

  if (form.body) {
    ctx.font = font(500, 44);
    ctx.fillStyle = "#374151";
    y = drawWrappedText(ctx, form.body, cx, y + 40, 860, 64);
  }

  const facts = [
    form.startText ? `শুরু: ${form.startText}` : "",
    form.fajrTime ? `ফজরের জামাত: ${form.fajrTime}` : "",
  ].filter(Boolean);
  if (facts.length) {
    y += 50;
    ctx.fillStyle = SAGE;
    ctx.beginPath();
    ctx.roundRect(120, y, NOTICE_W - 240, facts.length * 84 + 40, 28);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = EMERALD;
    ctx.font = font(700, 48);
    facts.forEach((fact, i) => ctx.fillText(fact, cx, y + 78 + i * 84));
  }

  ctx.fillStyle = EMERALD;
  ctx.font = font(600, 42);
  ctx.fillText("ছোট শিশুদের অভিভাবকের সঙ্গে আনুন", cx, NOTICE_H - 170);
  ctx.font = font(500, 36);
  ctx.fillStyle = "#5a6b60";
  ctx.fillText("রিজালুল ফজর · বিনামূল্যে · অরাজনৈতিক", cx, NOTICE_H - 100);
}

export type BannerForm = {
  mosqueName: string;
  headline: string;
  subline: string;
  fajrTime: string;
};

export function drawSocialBanner(canvas: HTMLCanvasElement, form: BannerForm) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = EMERALD;
  ctx.fillRect(0, 0, BANNER_W, BANNER_H);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, BANNER_H - 14, BANNER_W, 14);

  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = font(600, 36);
  ctx.fillText("রিজালুল ফজর", 70, 95);

  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 76);
  // Left-aligned wrap: reuse centred helper by offsetting is awkward,
  // so wrap manually with the same word logic.
  const words = (form.headline || "ফজরের ডাকে জাগো").split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > 900 && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  let y = 210;
  for (const l of lines.slice(0, 3)) {
    ctx.fillText(l, 70, y);
    y += 96;
  }

  ctx.font = font(500, 42);
  ctx.fillStyle = "#dce6df";
  if (form.subline) ctx.fillText(form.subline.slice(0, 60), 70, y + 10);
  ctx.font = font(600, 44);
  ctx.fillStyle = "#ffffff";
  const foot = [form.mosqueName, form.fajrTime ? `জামাত: ${form.fajrTime}` : ""]
    .filter(Boolean)
    .join(" · ");
  if (foot) ctx.fillText(foot.slice(0, 64), 70, BANNER_H - 60);

  // Simple dawn arch motif, right side — quiet, not decorative noise.
  ctx.strokeStyle = EMERALD_SOFT;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(BANNER_W - 170, BANNER_H - 120, 110, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(BANNER_W - 170, BANNER_H - 120, 42, 0, Math.PI * 2);
  ctx.fill();
}
