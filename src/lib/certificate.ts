import { drawWrappedText, font } from "@/lib/canvas";
import { formatDateBn } from "@/lib/date";

/**
 * Completion certificate (client-side PNG), Module 4 design.
 * Only for non-child / guardian pledges. A preview drawn before the
 * 40 days finish is watermarked honestly as a preview — never passed
 * off as a completed certificate. Child pledges never get one here:
 * no child serial/label/district exists to print.
 */

export const CERT_W = 1600;
export const CERT_H = 1131;

export function certificateEligibility(args: {
  isChild: boolean;
  isComplete: boolean;
}): "download" | "preview" | "none" {
  if (args.isChild) return "none";
  return args.isComplete ? "download" : "preview";
}

export function drawCertificate(
  canvas: HTMLCanvasElement,
  args: {
    label: string;
    serialLabel: string | null;
    startDate: string;
    endDate: string;
    isPreview: boolean;
  }
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  // Warm cream paper, emerald ink, gold frame — no gradients.
  ctx.fillStyle = "#faf8f2";
  ctx.fillRect(0, 0, CERT_W, CERT_H);
  ctx.strokeStyle = "#d4af37";
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, CERT_W - 72, CERT_H - 72);
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, CERT_W - 112, CERT_H - 112);

  const cx = CERT_W / 2;
  ctx.textAlign = "center";
  ctx.fillStyle = "#0b532c";
  ctx.font = font(600, 40);
  ctx.fillText("রিজালুল ফজর · RIJALUL FAJR", cx, 170);

  ctx.font = font(700, 76);
  ctx.fillText("সম্মাননা সনদ", cx, 290);
  ctx.fillStyle = "#d4af37";
  ctx.fillRect(cx - 120, 330, 240, 5);

  ctx.fillStyle = "#1c1c1c";
  ctx.font = font(500, 42);
  let y = drawWrappedText(
    ctx,
    `সন্তুষ্টিচিত্তে প্রত্যয়ন করা যাচ্ছে যে, ${args.label} ধারাবাহিকভাবে ৪০ দিন ফজরের নামাজের অঙ্গীকার সম্পন্ন করেছেন। আল্লাহ তাঁর এই অভ্যাস কবুল করুন এবং তাঁর পরিবার ও আপনজনদেরও ফজরের আলোয় জাগিয়ে তুলুন।`,
    cx,
    440,
    1240,
    64
  );

  ctx.font = font(500, 38);
  ctx.fillStyle = "#5a6b60";
  y += 40;
  ctx.fillText(
    `শুরু: ${formatDateBn(args.startDate)}  ·  সম্পন্ন: ${formatDateBn(args.endDate)}`,
    cx,
    y
  );
  if (args.serialLabel) {
    ctx.fillText(`সনদ নম্বর: ${args.serialLabel}`, cx, y + 64);
  }
  ctx.font = font(600, 36);
  ctx.fillStyle = "#0b532c";
  ctx.fillText("ইবাদতে ইখলাস, অংশগ্রহণে উৎসাহ, প্রযুক্তিতে নিরাপত্তা", cx, CERT_H - 130);

  if (args.isPreview) {
    ctx.save();
    ctx.translate(cx, CERT_H / 2);
    ctx.rotate(-0.32);
    ctx.font = font(700, 150);
    ctx.fillStyle = "rgba(11, 83, 44, 0.14)";
    ctx.fillText("প্রিভিউ — এখনো সম্পন্ন নয়", 0, 50);
    ctx.restore();
  }
}
