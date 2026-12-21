"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { ActionButton } from "@/components/ui/PendingButton";

export function LoginClient({ nextPath = "/admin" }: { nextPath?: string }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<"magic" | "google" | null>(null);

  async function sendMagicLink() {
    setBusy("magic");
    setMessage(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${nextPath}` },
      });
      setMessage(
        error
          ? "লিংক পাঠানো যায়নি। email ঠিক আছে কি না দেখে আবার চেষ্টা করুন।"
          : "আপনার email-এ login লিংক পাঠানো হয়েছে।"
      );
    } catch {
      setMessage("কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।");
    } finally {
      setBusy(null);
    }
  }

  async function googleLogin() {
    setBusy("google");
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback?next=${nextPath}` },
      });
    } catch {
      setMessage("Google login চালু করা যায়নি।");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="font-medium">Email</span>
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-1 min-h-11 w-full rounded-xl border px-3"
          autoComplete="email"
        />
      </label>
      <ActionButton
        pending={busy === "magic"}
        pendingText="অপেক্ষা করুন… লিংক পাঠানো হচ্ছে"
        disabled={busy !== null || !email.includes("@")}
        onClick={sendMagicLink}
        className="min-h-11 w-full rounded-xl bg-emerald-700 px-4 text-white"
      >
        Email-এ login লিংক পাঠাও
      </ActionButton>
      <ActionButton
        pending={busy === "google"}
        pendingText="অপেক্ষা করুন… Google-এ নেওয়া হচ্ছে"
        disabled={busy !== null}
        onClick={googleLogin}
        className="min-h-11 w-full rounded-xl border px-4"
      >
        Google দিয়ে login
      </ActionButton>
      {message ? (
        <p role="status" className="text-slate-700">
          {message}
        </p>
      ) : null}
    </div>
  );
}
