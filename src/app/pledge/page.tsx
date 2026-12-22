import type { Metadata } from "next";
import { PendingLink } from "@/components/ui/PendingButton";
import { PledgeClient } from "./PledgeClient";
import { Icon } from "@/components/ui/Icon";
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
      <p className="flex flex-wrap items-center gap-1.5 rounded-card border border-border-sage bg-cream p-5 text-sm leading-[1.7] text-ink">
        <Icon name="shield" size={20} className="shrink-0 text-emerald-deep" filled />
        শিশুর অঙ্গীকারের আগে{" "}
        <PendingLink
          href="/safety"
          className="font-semibold text-emerald-deep underline hover:text-emerald-hover"
        >
          অভিভাবক ও শিশু নিরাপত্তা নির্দেশনা
        </PendingLink>{" "}
        পড়ে নিন — শিশুরা সবসময় অভিভাবকের সাথে মসজিদে যাবে।
      </p>
    </div>
  );
}
