import type { Metadata } from "next";
import { LoginClient } from "@/app/admin/login/LoginClient";

export const metadata: Metadata = {
  title: "Mosque Admin Login | রিজালুল ফজর",
  robots: { index: false, follow: false },
};

export default function MosqueAdminLoginPage() {
  return (
    <section className="mx-auto max-w-md rounded-2xl border bg-white p-6">
      <h1 className="text-2xl font-bold">Mosque Admin login</h1>
      <p className="mb-4 mt-1 text-slate-600">
        শুধু আমন্ত্রিত মসজিদ সংগঠকদের জন্য। আমন্ত্রণের email দিয়েই login করুন।
      </p>
      <LoginClient nextPath="/mosque-admin" />
    </section>
  );
}
