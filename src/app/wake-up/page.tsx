import type { Metadata } from "next";
import { WakeUpClient } from "./WakeUpClient";

export const metadata: Metadata = {
  title: "জাগরণ শৃঙ্খল | রিজালুল ফজর",
  description: "ফজরে একে অপরকে জাগিয়ে তোলার আমন্ত্রণ শৃঙ্খল। কোনো নাম বা মোবাইল নম্বর সংগ্রহ করা হয় না।",
};

export default function WakeUpPage() {
  return <WakeUpClient />;
}
