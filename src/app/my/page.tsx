import type { Metadata } from "next";
import { MyClient } from "./MyClient";

export const metadata: Metadata = {
  title: "আমার অগ্রগতি | রিজালুল ফজর",
  description:
    "Login ছাড়াই এই device-এ সংরক্ষিত তথ্য থেকে আপনার ৪০ দিনের ফজর অঙ্গীকারের অগ্রগতি ও আজকের চেক-ইন অবস্থা দেখুন।",
};

export default function MyPage() {
  return <MyClient />;
}
