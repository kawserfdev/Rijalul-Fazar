"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ActionButton } from "@/components/ui/PendingButton";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/design";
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
    <div className="space-y-3 rounded-[24px] border border-gold bg-cream p-5 text-center shadow-card">
      <p className="flex items-center justify-center gap-2 text-lg font-bold text-emerald-deep">
        <Icon name="qr_code_2" size={24} />
        মসজিদ QR কোড জেনারেটর
      </p>
      <p className="font-semibold">{mosqueNameBn}</p>
      {dataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- generated data URL
        <img
          src={dataUrl}
          alt={`${mosqueNameBn} চেক-ইন QR কোড`}
          width={192}
          height={192}
          className="mx-auto h-48 w-48 rounded-card border-2 border-emerald-deep bg-white p-2"
        />
      ) : (
        <p className="text-sm text-text-muted">QR তৈরি হচ্ছে…</p>
      )}
      <p className="font-mono text-xs tracking-wide text-text-muted">{slug}</p>
      <p className="rounded-button border border-warning-border bg-warning-bg p-3 text-left text-sm leading-[1.7] text-warning-ink">
        <span className="font-bold">সতর্কতা: </span>
        {QR_NOT_VERIFIED_BN} মসজিদ কমিটির অনুমোদন ও তত্ত্বাবধান আবশ্যক।
      </p>
      <p className="text-sm break-all text-text-muted">{url}</p>
      {error ? <p className="text-sm text-warning-ink">{error}</p> : null}
      {copied ? <p className="text-sm text-emerald-deep">লিংক কপি হয়েছে।</p> : null}
      <div className="flex flex-wrap justify-center gap-2">
        <ActionButton onClick={download} disabled={!dataUrl} className={buttonClass("primary")}>
          <Icon name="print" size={18} />
          QR ও প্রিন্ট (PNG)
        </ActionButton>
        <ActionButton onClick={copyLink} className={buttonClass("gold")}>
          <Icon name="content_copy" size={18} />
          লিংক কপি করুন
        </ActionButton>
      </div>
    </div>
  );
}
