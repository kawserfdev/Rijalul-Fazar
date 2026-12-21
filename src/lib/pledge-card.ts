import { COLORS, drawWrappedText, font } from "@/lib/canvas";
import { formatDateBn } from "@/lib/date";
import { districtNameBn } from "@/lib/districts";

/**
 * Client-side 40-day pledge card (1080×1920 PNG), shared by the pledge
 * flow and the device dashboard re-download. Only ever drawn with a
 * non-child serial — child pledges have no serial and no card.
 */

export const PLEDGE_CARD_W = 1080;
export const PLEDGE_CARD_H = 1920;

export function drawPledgeCard(
  canvas: HTMLCanvasElement,
  args: { label: string; districtCode: string; serialLabel: string; startDate: string | null }
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.fillStyle = COLORS.deep;
  ctx.fillRect(0, 0, PLEDGE_CARD_W, PLEDGE_CARD_H);
  ctx.fillStyle = COLORS.amber;
  ctx.fillRect(0, 0, PLEDGE_CARD_W, 18);
  ctx.fillRect(0, PLEDGE_CARD_H - 18, PLEDGE_CARD_W, 18);

  const cx = PLEDGE_CARD_W / 2;
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.amberSoft;
  ctx.font = font(600, 52);
  ctx.fillText("রিজালুল ফজর", cx, 240);

  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 88);
  let y = drawWrappedText(ctx, "৪০ দিনের ফজর অঙ্গীকার", cx, 420, 920, 120);

  ctx.font = font(600, 64);
  ctx.fillStyle = COLORS.amberSoft;
  y = drawWrappedText(ctx, args.label, cx, y + 60, 920, 88);

  ctx.font = font(500, 52);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`জেলা: ${districtNameBn(args.districtCode)}`, cx, y + 60);
  if (args.startDate) {
    ctx.fillText(`শুরু: ${formatDateBn(args.startDate)}`, cx, y + 150);
  }

  ctx.fillStyle = COLORS.teal;
  ctx.beginPath();
  ctx.roundRect(90, 1180, PLEDGE_CARD_W - 180, 220, 32);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 72);
  ctx.fillText(args.serialLabel, cx, 1320);

  ctx.font = font(600, 44);
  ctx.fillText("ছোট শিশুদের অভিভাবকের সঙ্গে আনুন", cx, PLEDGE_CARD_H - 260);
  ctx.fillText("এশার পরপরই ঘুমানোর অভ্যাস গড়ুন", cx, PLEDGE_CARD_H - 190);
  ctx.fillStyle = COLORS.amberSoft;
  ctx.font = font(500, 38);
  ctx.fillText("বিনামূল্যে · অরাজনৈতিক · গোপনীয়তা-সচেতন", cx, PLEDGE_CARD_H - 110);
}
