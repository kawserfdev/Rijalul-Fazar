"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ActionButton, PendingButton } from "@/components/ui/PendingButton";
import { Icon } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/design";
import { dashboardInputClass } from "@/components/dashboard/Dashboard";
import { PARTICIPANT_GROUP_LABELS } from "@/lib/dashboard-chart";
import {
  MIGRATION_PENDING_BN,
  PARTICIPANT_GROUPS,
  parseMosqueQrCode,
  totalVerifiedCount,
  verifiedAttendanceSchema,
  type VerifiedCounts,
} from "@/lib/dashboard-functionality";
import { recordVerifiedAttendanceAction } from "@/app/mosque-admin/actions";

/**
 * QR scanner + manual check-in for mosque-admin verified attendance.
 *
 * Honesty rules shown in the UI and enforced server-side:
 * - Scanning a QR alone records NOTHING. Verified attendance exists
 *   only when the mosque admin confirms aggregate counts here.
 * - Counts are aggregate by participant group; children are one
 *   aggregate number — no child name/photo/phone/serial is collected.
 * - Verified attendance is separate from self-reported check-ins.
 * Camera scanning uses BarcodeDetector + getUserMedia where available
 * and falls back gracefully to manual code entry (the slug printed on
 * the mosque QR card) when unsupported or permission is denied.
 */

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect: (source: CanvasImageSource) => Promise<DetectedBarcode[]>;
}
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

const EMPTY_COUNTS: VerifiedCounts = {
  teen: 0,
  youth: 0,
  adult: 0,
  guardian: 0,
  child_with_guardian: 0,
};

export function VerifiedCheckinPanel({
  mosqueId,
  mosqueSlug,
  mosqueNameBn,
  todayIso,
  existing,
  available,
}: {
  mosqueId: string;
  mosqueSlug: string;
  mosqueNameBn: string;
  todayIso: string;
  existing: { counts: VerifiedCounts; source: "qr" | "manual" } | null;
  /** False before the migration is applied — honest notice, no fake save. */
  available: boolean;
}) {
  const [code, setCode] = useState("");
  const [source, setSource] = useState<"qr" | "manual">("manual");
  const [counts, setCounts] = useState<VerifiedCounts>(existing?.counts ?? EMPTY_COUNTS);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const parsedSlug = code.trim() ? parseMosqueQrCode(code) : null;
  const codeMatches = parsedSlug === mosqueSlug;
  const total = totalVerifiedCount(counts);

  function stopScanning() {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }

  useEffect(() => stopScanning, []);

  async function startScanning() {
    setMessage(null);
    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
      .BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setMessage(
        "এই ব্রাউজারে ক্যামেরা স্ক্যান সমর্থিত নয়। নিচে মসজিদের কোড হাতে লিখে যাচাই করুন — QR কার্ডে কোডটি ছাপা আছে।"
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
      // Wait a tick so the <video> element exists before attaching.
      await new Promise((resolve) => setTimeout(resolve, 50));
      const video = videoRef.current;
      if (!video) {
        stopScanning();
        return;
      }
      video.srcObject = stream;
      await video.play();
      const detector = new Detector({ formats: ["qr_code"] });
      const tick = async () => {
        if (!streamRef.current) return;
        try {
          const results = await detector.detect(video);
          const raw = results[0]?.rawValue;
          if (raw) {
            const slug = parseMosqueQrCode(raw);
            stopScanning();
            if (slug === mosqueSlug) {
              setCode(raw);
              setSource("qr");
              setMessage(
                "QR কোড মিলেছে। এখন উপস্থিতির সমষ্টিগত সংখ্যা দিয়ে নিশ্চিত করুন — স্ক্যান একাই যাচাইকৃত হাজিরা নয়।"
              );
            } else {
              setMessage(
                "এই QR কোডটি এই মসজিদের নয়। নিজের মসজিদের QR স্ক্যান করুন অথবা কোড হাতে লিখুন।"
              );
            }
            return;
          }
        } catch {
          // Transient detect errors are ignored; manual entry stays open.
        }
        scanTimerRef.current = window.setTimeout(tick, 300);
      };
      void tick();
    } catch {
      stopScanning();
      setMessage(
        "ক্যামেরার অনুমতি পাওয়া যায়নি। নিচে মসজিদের কোড হাতে লিখে যাচাই করুন — QR কার্ডে কোডটি ছাপা আছে।"
      );
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const parsed = verifiedAttendanceSchema.safeParse({
      mosqueId,
      prayerDate: todayIso,
      source,
      code,
      counts,
    });
    if (!parsed.success || !codeMatches) {
      event.preventDefault();
      setMessage(
        !codeMatches
          ? "মসজিদের কোড মেলেনি। QR স্ক্যান করুন অথবা QR কার্ডে ছাপা কোডটি হুবহু লিখুন।"
          : "অন্তত একজন উপস্থিতির সংখ্যা দিন এবং সংখ্যাগুলো ঠিক আছে কি না দেখুন।"
      );
    }
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-button border border-warning-border bg-warning-bg p-3 text-sm leading-[1.7] text-warning-ink">
        <Icon name="qr_code_scanner" size={20} className="mt-0.5 shrink-0" />
        <span>
          QR স্ক্যান একাই যাচাইকৃত হাজিরা নয়। {mosqueNameBn}-এর দায়িত্বশীল হিসেবে আপনি সমষ্টিগত সংখ্যা
          নিশ্চিত করলেই তা <span className="font-bold">মসজিদ-যাচাইকৃত হাজিরা</span> হিসেবে আলাদা
          হিসাবে যোগ হবে — স্ব-প্রতিবেদিত চেক-ইনের সঙ্গে কখনো মেশানো হবে না। শিশুদের কোনো ব্যক্তিগত তথ্য
          নেওয়া হয় না, শুধু অভিভাবকসহ শিশুর মোট সংখ্যা।
        </span>
      </p>

      {!available ? (
        <p className="rounded-button border border-pending-border bg-pending-bg p-3 text-sm leading-[1.7] text-pending-ink">
          {MIGRATION_PENDING_BN}
        </p>
      ) : null}
      {existing ? (
        <p className="text-sm text-emerald-deep">
          আজকের যাচাইকৃত হাজিরা ইতিমধ্যে নিশ্চিত করা আছে। আবার সংরক্ষণ করলে একই দিনের হিসাব হালনাগাদ
          হবে, দ্বিগুণ যোগ হবে না।
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {scanning ? (
          <ActionButton onClick={stopScanning} className={buttonClass("secondary")}>
            <Icon name="videocam_off" size={18} />
            স্ক্যান বন্ধ করুন
          </ActionButton>
        ) : (
          <ActionButton onClick={startScanning} className={buttonClass("primary")}>
            <Icon name="qr_code_scanner" size={18} />
            ক্যামেরা দিয়ে QR স্ক্যান করুন
          </ActionButton>
        )}
      </div>
      {scanning ? (
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label="QR স্ক্যান ক্যামেরা"
          className="aspect-video w-full max-w-md rounded-card border-2 border-emerald-deep bg-ink object-cover"
        />
      ) : null}
      {message ? (
        <p role="status" className="text-sm leading-[1.7] text-text-muted">
          {message}
        </p>
      ) : null}

      <form action={recordVerifiedAttendanceAction} onSubmit={handleSubmit} className="space-y-4">
        <input type="hidden" name="mosque_id" value={mosqueId} />
        <input type="hidden" name="prayer_date" value={todayIso} />
        <input type="hidden" name="source" value={source} />
        <label className="block max-w-md">
          <span className="text-sm font-medium">
            মসজিদের কোড (QR স্ক্যান অথবা হাতে লিখুন: <span className="font-mono">{mosqueSlug}</span>)
          </span>
          <input
            name="code"
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setSource("manual");
            }}
            required
            autoComplete="off"
            placeholder={mosqueSlug}
            className={`${dashboardInputClass} mt-1 font-mono`}
          />
        </label>
        {code.trim() ? (
          <p className={`text-sm ${codeMatches ? "text-emerald-deep" : "text-warning-ink"}`}>
            {codeMatches ? "কোড এই মসজিদের সঙ্গে মিলেছে।" : "কোড এই মসজিদের সঙ্গে মেলেনি।"}
          </p>
        ) : null}

        <fieldset>
          <legend className="text-sm font-medium">
            আজকের উপস্থিতি — বিভাগ অনুযায়ী সমষ্টিগত সংখ্যা (নাম নয়)
          </legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PARTICIPANT_GROUPS.map((group) => (
              <label key={group} className="block">
                <span className="text-sm text-text-muted">{PARTICIPANT_GROUP_LABELS[group]}</span>
                <input
                  name={`count_${group}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={10000}
                  value={counts[group]}
                  onChange={(event) =>
                    setCounts((prev: VerifiedCounts) => ({
                      ...prev,
                      [group]: Math.max(0, Math.min(10000, Number(event.target.value) || 0)),
                    }))
                  }
                  className={`${dashboardInputClass} mt-1`}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <PendingButton className={buttonClass("gold")}>
          <Icon name="verified" size={18} />
          যাচাইকৃত হাজিরা নিশ্চিত করুন
        </PendingButton>
        <p className="text-sm text-text-muted">
          মোট নিশ্চিত করা হচ্ছে: {total} জন (সমষ্টিগত)। ছোট সংখ্যা (১–৪) পাবলিক হিসাবে গোপন রাখা হয়।
        </p>
      </form>
    </div>
  );
}
