import type { Metadata } from "next";
import { FajrKitClient } from "./FajrKitClient";

export const metadata: Metadata = {
  title: "FajrKit — পোস্টার ও হাজিরা শিট | রিজালুল ফজর",
  description:
    "৩০ সেকেন্ডে মসজিদের রিজালুল ফজর পোস্টার ও ৪০ দিনের প্রিন্টযোগ্য হাজিরা শিট তৈরি করুন। সবকিছু ব্রাউজারেই তৈরি হয়।",
};

export default async function FajrKitPage({
  searchParams,
}: {
  searchParams: Promise<{ mosque?: string }>;
}) {
  const { mosque } = await searchParams;
  return <FajrKitClient initialMosqueName={(mosque ?? "").slice(0, 120)} />;
}
