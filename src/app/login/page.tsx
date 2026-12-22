import type { Metadata } from "next";
import { LoginClient } from "@/app/admin/login/LoginClient";
import { PendingLink } from "@/components/ui/PendingButton";

export const metadata: Metadata = {
  title: "Login | রিজালুল ফজর",
  description:
    "Email magic link বা Google দিয়ে login করে আপনার ৪০ দিনের অঙ্গীকারের অগ্রগতি সব device-এ দেখুন।",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-emerald-100 bg-white p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-950">আপনার account-এ login করুন</h1>
        <p className="mt-1 leading-[1.7] text-slate-600">
          Login করলে এই device-এর অঙ্গীকার account-এর সঙ্গে যুক্ত করা যাবে এবং অন্য device-এও অগ্রগতি দেখা
          যাবে। Login ছাড়াও device-এর অগ্রগতি আগের মতোই চলবে।
        </p>
      </div>
      <LoginClient nextPath="/my" />
      <PendingLink
        href="/my"
        className="min-h-11 w-full rounded-xl border border-slate-300 px-4 py-2.5 font-semibold text-slate-800 no-underline hover:bg-slate-50"
      >
        Login ছাড়া আমার অগ্রগতি দেখুন
      </PendingLink>
    </section>
  );
}
