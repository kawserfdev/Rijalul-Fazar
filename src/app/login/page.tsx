import type { Metadata } from "next";
import { LoginClient } from "@/app/admin/login/LoginClient";
import { PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass } from "@/components/ui/design";

export const metadata: Metadata = {
  title: "Login | রিজালুল ফজর",
  description:
    "Email magic link বা Google দিয়ে login করে আপনার ৪০ দিনের অঙ্গীকারের অগ্রগতি সব device-এ দেখুন।",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-card border border-border-sage bg-white shadow-card md:grid-cols-2">
      <section className="flex flex-col justify-between gap-8 bg-emerald-deep p-6 text-white sm:p-8">
        <div className="space-y-4">
          <Badge kind="gold">নিরাপদ প্রবেশ</Badge>
          <h1 className="text-3xl font-bold leading-snug">
            ফজরের আলোয় জাগুক
            <br />
            বাংলাদেশ
          </h1>
          <p className="leading-[1.8] text-emerald-50">
            পাসওয়ার্ডের ঝামেলা নেই। Email-এ একটা link পাঠাব, click করলেই ঢুকে যাবেন — চায়ের কাপ শেষ
            হওয়ার আগেই, ইনশাআল্লাহ।
          </p>
          <p className="leading-[1.8] text-emerald-50">
            নিজের জন্য তো বটেই, বাবা-মা আর সন্তানের পরকালের জন্যও এই ভোরের অভ্যাসটা গড়ে তুলুন।
          </p>
        </div>
        <p className="rounded-card border border-white/25 bg-white/10 p-4 text-sm leading-[1.8]">
          গোপনীয়তা সুরক্ষিত: আপনার email কখনোই পাবলিক ওয়ালে বা অন্য কারও কাছে প্রকাশ করা হয় না। শিশুর তথ্য
          তো নয়ই।
        </p>
      </section>
      <section className="space-y-5 p-6 sm:p-8">
        <div>
          <h2 className="text-2xl font-bold text-emerald-deep">আপনার account-এ login করুন</h2>
          <p className="mt-1 leading-[1.8] text-text-muted">
            Login করলে এই device-এর অঙ্গীকার account-এর সঙ্গে যুক্ত করা যাবে এবং অন্য device-এও অগ্রগতি
            দেখা যাবে। Login ছাড়াও device-এর অগ্রগতি আগের মতোই চলবে।
          </p>
        </div>
        <LoginClient nextPath="/my" />
        <PendingLink href="/my" className={buttonClass("secondary", "w-full")}>
          Login ছাড়া আমার অগ্রগতি দেখুন
        </PendingLink>
        <p className="text-center text-sm text-text-muted">
          মসজিদ সংগঠক?{" "}
          <PendingLink
            href="/mosque-admin/login"
            className="font-semibold text-emerald-deep underline"
          >
            Mosque Admin login
          </PendingLink>
        </p>
      </section>
    </div>
  );
}
