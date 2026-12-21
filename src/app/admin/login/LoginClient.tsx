"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { Spinner } from "@/components/ui/PendingButton";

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
      <button
        type="button"
        disabled={busy !== null || !email.includes("@")}
        aria-busy={busy === "magic"}
        onClick={sendMagicLink}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-white disabled:cursor-wait disabled:opacity-60"
      >
        {busy === "magic" ? (
          <>
            <Spinner />
            <span>লিংক পাঠানো হচ্ছে…</span>
          </>
        ) : (
          "Email-এ login লিংক পাঠাও"
        )}
      </button>
      <button
        type="button"
        disabled={busy !== null}
        aria-busy={busy === "google"}
        onClick={googleLogin}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 disabled:cursor-wait disabled:opacity-60"
      >
        {busy === "google" ? (
          <>
            <Spinner />
            <span>Google-এ নেওয়া হচ্ছে…</span>
          </>
        ) : (
          "Google দিয়ে login"
        )}
      </button>
      {message ? (
        <p role="status" className="text-slate-700">
          {message}
        </p>
      ) : null}
    </div>
  );
}
