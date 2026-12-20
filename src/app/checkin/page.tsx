import type { Metadata } from "next";
import { CheckinClient } from "./CheckinClient";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { getTurnstileSiteKey } from "@/lib/security/turnstile.server";

export const metadata: Metadata = {
  title: "আজকের ফজর চেক-ইন | রিজালুল ফজর",
  description:
    "জেলা অনুযায়ী সম্মিলিত স্ব-প্রতিবেদিত ফজর অংশগ্রহণ দেখুন এবং আজকের চেক-ইন করুন। ব্যক্তিগত র‍্যাংকিং নয়।",
};

export default function CheckinPage() {
  return <CheckinClient initialMode={getFeatureMode()} turnstileSiteKey={getTurnstileSiteKey()} />;
}
