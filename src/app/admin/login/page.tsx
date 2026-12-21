import type { Metadata } from "next";
import { LoginClient } from "./LoginClient";

export const metadata: Metadata = {
  title: "Admin Login | রিজালুল ফজর",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <section className="mx-auto max-w-md rounded-2xl border bg-white p-6">
      <h1 className="text-2xl font-bold">Super Admin login</h1>
      <p className="mb-4 mt-1 text-slate-600">শুধু অনুমোদিত email-এর জন্য।</p>
      <LoginClient />
    </section>
  );
}
