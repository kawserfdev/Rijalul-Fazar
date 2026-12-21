import type { Metadata } from "next";
import Link from "next/link";
import { PledgeClient } from "./PledgeClient";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { getTurnstileSiteKey } from "@/lib/security/turnstile.server";

export const metadata: Metadata = {
  title: "৪০ দিনের ফজর অঙ্গীকার | রিজালুল ফজর",
  description:
    "৪০ দিন ফজরের জামাতে অংশ নেওয়ার অঙ্গীকার করুন এবং সিরিয়াল নম্বরসহ শেয়ারযোগ্য কার্ড ডাউনলোড করুন।",
};

export default function PledgePage() {
  return (
    <div className="flex flex-col gap-6">
      <PledgeClient initialMode={getFeatureMode()} turnstileSiteKey={getTurnstileSiteKey()} />
      <p className="text-sm leading-[1.7] text-slate-700">
        শিশুর অঙ্গীকারের আগে{" "}
        <Link href="/safety" className="font-semibold text-emerald-800 hover:text-emerald-900">
          অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা
        </Link>{" "}
        পড়ে নিন — শিশুরা সবসময় অভিভাবকের সাথে মসজিদে যাবে।
      </p>
    </div>
  );
}
