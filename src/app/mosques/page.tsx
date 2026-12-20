import type { Metadata } from "next";
import { MosquesClient } from "./MosquesClient";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { getTurnstileSiteKey } from "@/lib/security/turnstile.server";

export const metadata: Metadata = {
  title: "যাচাইকৃত মসজিদ তালিকা | রিজালুল ফজর",
  description:
    "রিজালুল ফজর ক্যাম্পেইন চলমান যাচাইকৃত মসজিদের তালিকা দেখুন, অথবা আপনার মসজিদ যাচাইয়ের জন্য জমা দিন।",
};

export default function MosquesPage() {
  return <MosquesClient initialMode={getFeatureMode()} turnstileSiteKey={getTurnstileSiteKey()} />;
}
