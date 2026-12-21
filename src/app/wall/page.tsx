import type { Metadata } from "next";
import { WallClient } from "./WallClient";
import { getFeatureMode } from "@/lib/feature-mode.server";

export const metadata: Metadata = {
  title: "অঙ্গীকারের দেয়াল | রিজালুল ফজর",
  description:
    "সম্মতি সাপেক্ষে প্রকাশিত ৪০ দিনের ফজর অঙ্গীকার — নাম-পরিচয় ছাড়াই নিরাপদ লেবেলে। শিশুদের অঙ্গীকার কখনো এখানে দেখানো হয় না।",
};

export default function WallPage() {
  return <WallClient initialMode={getFeatureMode()} />;
}
