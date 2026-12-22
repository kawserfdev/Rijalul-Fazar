"use client";

import { useState } from "react";
import { ActionButton } from "@/components/ui/PendingButton";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/design";
import {
  buildPdfFromJpegPages,
  type PdfJpegPage,
  type PdfReportSection,
} from "@/lib/dashboard-functionality";

/**
 * Client-side PDF report from real admin aggregates (sections shaped
 * server-side from live data). Pages are rendered on canvas so Bangla
 * text shapes correctly with the loaded Hind Siliguri font, then
 * embedded as JPEG pages into a real PDF — no fake numbers, no server
 * round-trip, no extra dependency.
 */

const PAGE_W = 1240; // A4 at ~150dpi
const PAGE_H = 1754;
const MARGIN = 90;
const FONT = '"Hind Siliguri", "Noto Sans Bengali", sans-serif';

function wrapLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [""];
}

async function renderPages(sections: PdfReportSection[]): Promise<PdfJpegPage[]> {
  await document.fonts.ready;
  const pages: PdfJpegPage[] = [];
  let canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  let ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  let y = 0;

  const finishPage = async () => {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92)
    );
    if (!blob) throw new Error("page render failed");
    pages.push({
      jpeg: new Uint8Array(await blob.arrayBuffer()),
      width: PAGE_W,
      height: PAGE_H,
    });
  };

  const startPage = (first: boolean) => {
    canvas = document.createElement("canvas");
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const next = canvas.getContext("2d");
    if (!next) throw new Error("canvas unavailable");
    ctx = next;
    ctx.fillStyle = "#fffdf7";
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, PAGE_W - 72, PAGE_H - 72);
    ctx.fillStyle = "#0b532c";
    ctx.textAlign = "left";
    ctx.font = `700 44px ${FONT}`;
    ctx.fillText(
      first ? "রিজালুল ফজর — সমষ্টিগত প্রতিবেদন" : "রিজালুল ফজর — প্রতিবেদন (চলমান)",
      MARGIN,
      130
    );
    ctx.fillStyle = "#d4af37";
    ctx.fillRect(MARGIN, 152, PAGE_W - MARGIN * 2, 4);
    y = 220;
  };

  startPage(true);
  for (const section of sections) {
    if (y > PAGE_H - 260) {
      await finishPage();
      startPage(false);
    }
    ctx.fillStyle = "#0b532c";
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText(section.heading, MARGIN, y);
    y += 30;
    ctx.fillStyle = "#13753e";
    ctx.fillRect(MARGIN, y, 120, 3);
    y += 52;
    ctx.font = `400 28px ${FONT}`;
    ctx.fillStyle = "#1c1c1c";
    for (const rawLine of section.lines) {
      for (const line of wrapLine(ctx, rawLine, PAGE_W - MARGIN * 2)) {
        if (y > PAGE_H - 140) {
          await finishPage();
          startPage(false);
          ctx.font = `400 28px ${FONT}`;
          ctx.fillStyle = "#1c1c1c";
        }
        ctx.fillText(line, MARGIN, y);
        y += 44;
      }
      y += 8;
    }
    y += 36;
  }
  ctx.font = `400 24px ${FONT}`;
  ctx.fillStyle = "#5a6b60";
  ctx.fillText("ইবাদতে ইখলাস, অংশগ্রহণে উৎসাহ, প্রযুক্তিতে নিরাপত্তা", MARGIN, PAGE_H - 90);
  await finishPage();
  return pages;
}

export function PdfReportButton({ sections }: { sections: PdfReportSection[] }) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function downloadPdf() {
    setError(null);
    setDone(false);
    try {
      const pages = await renderPages(sections);
      const pdf = buildPdfFromJpegPages(pages);
      const blob = new Blob([pdf.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "rijalul-fajr-aggregate-report.pdf";
      anchor.click();
      URL.revokeObjectURL(url);
      setDone(true);
    } catch {
      setError("PDF তৈরি করা যায়নি। আবার চেষ্টা করুন, অথবা CSV রিপোর্ট ব্যবহার করুন।");
    }
  }

  return (
    <div className="space-y-2">
      <ActionButton onClick={downloadPdf} className={`${buttonClass("primary")} w-full`}>
        <Icon name="picture_as_pdf" size={20} />
        PDF প্রতিবেদন ডাউনলোড (আসল সমষ্টিগত হিসাব)
      </ActionButton>
      {done ? <p className="text-sm text-emerald-deep">PDF ডাউনলোড শুরু হয়েছে।</p> : null}
      {error ? <p className="text-sm text-warning-ink">{error}</p> : null}
    </div>
  );
}
