"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ActionButton } from "@/components/ui/PendingButton";
import { buildMosqueQrUrl, QR_NOT_VERIFIED_BN } from "@/lib/phase3";

/**
 * Mosque QR card for printing at the mosque entrance. The QR opens the
 * check-in page prefilled with this mosque; scans record self-reported
 * check-ins only — never verified attendance (labelled on the card).
 */
export function MosqueQrCard({ mosqueNameBn, slug }: { mosqueNameBn: string; slug: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [url] = useState<string>(() =>
    typeof window === "undefined" ? "" : buildMosqueQrUrl(window.location.origin, slug)
  );
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qrUrl = buildMosqueQrUrl(window.location.origin, slug);
    let cancelled = false;
    QRCode.toDataURL(qrUrl, { width: 512, margin: 2 })
      .then((value) => {
        if (!cancelled) setDataUrl(value);
      })
      .catch(() => {
        if (!cancelled) setError("QR তৈরি করা যায়নি। লিংকটি কপি করে ব্যবহার করুন।");
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError("কপি করা যায়নি। লিংকটি নিজে নির্বাচন করে কপি করুন।");
    }
  }

  function download() {
    if (!dataUrl) return;
    const anchor = document.createElement("a");
    anchor.href = dataUrl;
    anchor.download = `rijalul-fajr-qr-${slug}.png`;
    anchor.click();
  }

  return (
    <div className="space-y-3 rounded-xl border bg-slate-50 p-4">
      <p className="font-semibold text-slate-950">মসজিদ QR — {mosqueNameBn}</p>
      {dataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- generated data URL
        <img
          src={dataUrl}
          alt={`${mosqueNameBn} চেক-ইন QR কোড`}
          width={192}
          height={192}
          className="h-48 w-48 rounded-lg bg-white p-2"
        />
      ) : (
        <p className="text-sm text-slate-600">QR তৈরি হচ্ছে…</p>
      )}
      <p className="text-sm leading-[1.7] text-slate-600">{QR_NOT_VERIFIED_BN}</p>
      <p className="text-sm break-all text-slate-500">{url}</p>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {copied ? <p className="text-sm text-emerald-800">লিংক কপি হয়েছে।</p> : null}
      <div className="flex flex-wrap gap-2">
        <ActionButton
          onClick={download}
          disabled={!dataUrl}
          className="min-h-11 rounded-xl bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800"
        >
          QR PNG download
        </ActionButton>
        <ActionButton
          onClick={copyLink}
          className="min-h-11 rounded-xl border border-emerald-200 bg-white px-4 font-semibold text-emerald-900 hover:bg-emerald-50"
        >
          লিংক কপি করুন
        </ActionButton>
      </div>
    </div>
  );
}
