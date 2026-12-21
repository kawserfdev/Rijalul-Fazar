import type { Metadata } from "next";
import { CheckinClient } from "./CheckinClient";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { isValidMosqueSlug } from "@/lib/phase3";
import { resolveQrMosque } from "@/lib/phase3.server";
import { getTurnstileSiteKey } from "@/lib/security/turnstile.server";

export const metadata: Metadata = {
  title: "আজকের ফজর চেক-ইন | রিজালুল ফজর",
  description:
    "জেলা অনুযায়ী সম্মিলিত স্ব-প্রতিবেদিত ফজর অংশগ্রহণ দেখুন এবং আজকের চেক-ইন করুন। ব্যক্তিগত র‍্যাংকিং নয়।",
};

export default async function CheckinPage({
  searchParams,
}: {
  searchParams: Promise<{ mosque?: string; source?: string }>;
}) {
  const { mosque, source } = await searchParams;
  // QR landing: /checkin?mosque=<slug>&source=qr — prefill only for a
  // verified, active mosque. A scan is self-reported, never verified.
  const qrMosque =
    source === "qr" && mosque && isValidMosqueSlug(mosque) ? await resolveQrMosque(mosque) : null;
  return (
    <CheckinClient
      initialMode={getFeatureMode()}
      turnstileSiteKey={getTurnstileSiteKey()}
      qrMosque={qrMosque}
    />
  );
}
