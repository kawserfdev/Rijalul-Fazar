import type { Metadata } from "next";
import { fetchAccountDashboard } from "@/lib/user-account.server";
import { MyClient } from "./MyClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "আমার অগ্রগতি | রিজালুল ফজর",
  description:
    "এই device-এ সংরক্ষিত তথ্য থেকে, অথবা login করে account থেকে, আপনার ৪০ দিনের ফজর অঙ্গীকারের অগ্রগতি ও চেক-ইন অবস্থা দেখুন।",
  robots: { index: false, follow: false },
};

export default async function MyPage() {
  const account = await fetchAccountDashboard();
  return <MyClient account={account} />;
}
