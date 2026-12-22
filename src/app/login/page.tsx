import type { Metadata } from "next";
import { LoginClient } from "@/app/admin/login/LoginClient";
import { PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass } from "@/components/ui/design";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = {
  title: "Login | রিজালুল ফজর",
  description:
    "Email magic link বা Google দিয়ে login করে আপনার ৪০ দিনের অঙ্গীকারের অগ্রগতি সব device-এ দেখুন।",
  robots: { index: false, follow: false },
};

/**
 * Auth (Stitch 1.1_auth_otp_flow layout/headings only): split emerald
 * panel + form panel, step indicator, account-type cards. The real flow
 * stays email magic-link + Google — no OTP fields are faked here.
 */
export default function LoginPage() {
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-lg border border-border-sage bg-white shadow-card md:grid-cols-2">
      <section className="flex flex-col justify-between gap-section-sm bg-emerald-deep p-gutter-xl text-white">
        <div className="space-y-gutter-lg">
          <Badge kind="gold">
            <Icon name="lock" size={14} />
            নিরাপদ প্রবেশ
          </Badge>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">
            ফজরের আলোয় জাগুক বাংলাদেশ
          </h1>
          <p className="text-body-lg text-emerald-50">
            কোনো পাসওয়ার্ডের ঝামেলা ছাড়াই নিরাপদে যুক্ত হোন — email-এ একটা magic link পাঠাব, click
            করলেই ঢুকে যাবেন, অথবা Google দিয়ে সরাসরি login করুন।
          </p>
          <p className="text-body-lg text-emerald-50">
            নিজের জন্য তো বটেই, বাবা-মা আর সন্তানের পরকালের জন্যও এই ভোরের অভ্যাসটা গড়ে তুলুন।
          </p>
          <ol className="flex items-center gap-gutter-sm" aria-label="প্রবেশের ধাপ">
            {[
              { n: "১", label: "তথ্য" },
              { n: "২", label: "লিংক যাচাই" },
              { n: "৩", label: "প্রবেশ" },
            ].map((step, i) => (
              <li key={step.n} className="flex items-center gap-gutter-sm">
                {i > 0 ? <Icon name="chevron_right" size={18} className="text-emerald-50" /> : null}
                <span className="flex items-center gap-gutter-xs text-label-lg">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 bg-white/10 font-semibold">
                    {step.n}
                  </span>
                  {step.label}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <p className="flex gap-gutter-sm rounded-md border border-white/25 bg-white/10 p-gutter-lg text-body-md">
          <Icon name="shield" size={20} className="shrink-0" />
          <span>
            গোপনীয়তা সুরক্ষিত: আপনার email কখনোই পাবলিক ওয়ালে বা অন্য কারও কাছে প্রকাশ করা হয় না। শিশুর
            তথ্য তো নয়ই।
          </span>
        </p>
      </section>

      <section className="space-y-gutter-lg p-gutter-xl">
        <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-lg-mobile text-emerald-deep">
              পাবলিক লগইন ও নিবন্ধন
            </h2>
            <p className="mt-gutter-xs text-body-md text-text-muted">
              আপনার অ্যাকাউন্টের ধরন নির্বাচন করে email দিন — magic link বা Google, যেটা সহজ। Login
              করলে এই device-এর অঙ্গীকার account-এর সঙ্গে যুক্ত করা যাবে; login ছাড়াও device-এর অগ্রগতি
              আগের মতোই চলবে।
            </p>
          </div>
          <Badge kind="verified">পাবলিক পোর্টাল</Badge>
        </div>

        <div className="grid gap-gutter-sm sm:grid-cols-2" aria-label="অ্যাকাউন্টের ধরন">
          <div className="rounded-md border-2 border-emerald-deep bg-sage p-gutter-lg">
            <Icon name="person" size={24} className="text-emerald-deep" />
            <p className="mt-gutter-sm font-headline text-headline-md text-emerald-deep">
              সাধারণ ইউজার (User)
            </p>
            <p className="text-body-md text-text-muted">মুসল্লি ও অভিভাবক লগইন</p>
          </div>
          <PendingLink
            href="/mosque-admin/login"
            className="rounded-md border border-border-sage bg-white p-gutter-lg no-underline hover:bg-sage"
          >
            <Icon name="mosque" size={24} className="text-emerald-deep" />
            <p className="mt-gutter-sm font-headline text-headline-md text-emerald-deep">
              মসজিদ ম্যানেজমেন্ট অ্যাডমিন
            </p>
            <p className="flex items-center gap-gutter-xs text-body-md text-text-muted">
              স্থানীয় মসজিদ কমিটি
              <Icon name="arrow_forward" size={16} />
            </p>
          </PendingLink>
        </div>

        <LoginClient nextPath="/my" />

        <p className="flex items-start justify-center gap-gutter-xs text-center text-body-md text-text-muted">
          <Icon name="lock" size={16} className="mt-1 shrink-0" />
          আপনার email কখনোই পাবলিক ওয়ালে বা অন্যদের কাছে প্রকাশ করা হবে না।
        </p>

        <div className="flex items-center gap-gutter-md" aria-hidden="true">
          <span className="h-px flex-1 bg-border-sage" />
          <span className="text-label-sm text-text-muted">অথবা</span>
          <span className="h-px flex-1 bg-border-sage" />
        </div>

        <PendingLink href="/my" className={buttonClass("secondary", "w-full")}>
          <Icon name="event_available" size={18} />
          Login ছাড়া আমার অগ্রগতি দেখুন
        </PendingLink>

        <p className="flex gap-gutter-sm rounded-md bg-cream p-gutter-lg text-body-md text-ink">
          <Icon name="verified_user" size={20} className="shrink-0 text-emerald-deep" />
          <span>
            <strong>শিশু সুরক্ষা ও অভিভাবক সম্মতি নীতি:</strong> ১৮ বছরের কম বয়সীদের কোনো পাবলিক
            প্রোফাইল, ছবি বা লিডারবোর্ড থাকে না এবং অভিভাবকের সরাসরি তত্ত্বাবধান বাধ্যতামূলক।
          </span>
        </p>
      </section>
    </div>
  );
}
