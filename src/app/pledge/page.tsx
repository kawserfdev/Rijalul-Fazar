import type { Metadata } from "next";
import { PledgeClient } from "./PledgeClient";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { getTurnstileSiteKey } from "@/lib/security/turnstile.server";

export const metadata: Metadata = {
  title: "৪০ দিনের ফজর অঙ্গীকার | রিজালুল ফজর",
  description:
    "৪০ দিন ফজরের জামাতে অংশ নেওয়ার অঙ্গীকার করুন এবং সিরিয়াল নম্বরসহ শেয়ারযোগ্য কার্ড ডাউনলোড করুন।",
};

export default function PledgePage() {
  return <PledgeClient initialMode={getFeatureMode()} turnstileSiteKey={getTurnstileSiteKey()} />;
}
