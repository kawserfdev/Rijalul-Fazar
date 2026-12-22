import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PendingLink } from "@/components/ui/PendingButton";
import { Badge, buttonClass } from "@/components/ui/design";
import { districtNameBn } from "@/lib/districts";
import { getFeatureMode } from "@/lib/feature-mode.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SuggestEditClient } from "./SuggestEditClient";

export const dynamic = "force-dynamic";

async function fetchMosque(slug: string) {
  if (getFeatureMode() !== "supabase") return null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("public_mosques")
      .select(
        "id,slug,name_bn,name_en,district_code,upazila_code,area_label_bn,verification_status"
      )
      .eq("slug", slug)
      .eq("verification_status", "verified")
      .maybeSingle();
    if (!data) return null;
    // Jamaat time lives on the base table; read it server-side, degrade honestly.
    let jamaatTime: string | null = null;
    try {
      const { createAdminClient } = await import("@/lib/admin/data.server");
      const { data: row } = await createAdminClient()
        .from("mosques")
        .select("fajr_jamaat_time,is_active")
        .eq("id", data.id)
        .maybeSingle();
      if (row && row.is_active === false) return null;
      jamaatTime = row?.fajr_jamaat_time ?? null;
    } catch {
      jamaatTime = null;
    }
    return { ...data, jamaatTime };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const mosque = await fetchMosque(slug);
  return {
    title: mosque ? `${mosque.name_bn} | রিজালুল ফজর` : "মসজিদ | রিজালুল ফজর",
    description: "যাচাইকৃত মসজিদের তথ্য ও ফজর জামাতের সময়।",
  };
}

export default async function MosqueDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const mosque = await fetchMosque(slug);
  if (!mosque) notFound();

  return (
    <div className="space-y-6">
      <p className="text-sm text-text-muted">
        <PendingLink href="/" className="underline">
          হোম
        </PendingLink>{" "}
        ›{" "}
        <PendingLink href="/mosques" className="underline">
          মসজিদ তালিকা
        </PendingLink>{" "}
        › <span className="font-semibold text-emerald-deep">{mosque.name_bn}</span>
      </p>

      <section className="rounded-card border border-border-sage border-t-4 border-t-emerald-deep bg-white p-5 shadow-card sm:p-6">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-emerald-deep sm:text-3xl">
          {mosque.name_bn}
          <Badge kind="verified" />
        </h1>
        {mosque.name_en ? <p className="mt-1 text-text-muted">{mosque.name_en}</p> : null}
        <p className="mt-2 leading-[1.7]">
          {[mosque.area_label_bn, districtNameBn(mosque.district_code)].filter(Boolean).join(", ")}
        </p>
        <div className="mt-4">
          <SuggestEditClient slug={mosque.slug} />
        </div>
      </section>

      <section className="rounded-card border border-border-sage bg-white p-5 shadow-card sm:p-6">
        <h2 className="text-lg font-bold text-emerald-deep">ফজর জামাতের সময়</h2>
        {mosque.jamaatTime ? (
          <p className="mt-2 text-3xl font-bold text-emerald-deep">
            {mosque.jamaatTime.slice(0, 5)}
          </p>
        ) : (
          <p className="mt-2 leading-[1.7] text-text-muted">
            জামাতের সময় এখনো আমাদের কাছে পৌঁছায়নি। সঠিক সময়ের জন্য মসজিদের স্থানীয় নোটিশ অনুসরণ করুন —
            জানা থাকলে ওপরে সংশোধনের অনুরোধে জানিয়ে দিন, সবার উপকার হবে।
          </p>
        )}
      </section>

      <section className="rounded-card bg-emerald-deep p-5 text-white sm:p-6">
        <h2 className="text-lg font-bold">এই মসজিদে ৪০ দিনের অঙ্গীকার</h2>
        <p className="mt-1 leading-[1.7]">
          বাবা-মা, সন্তান আর প্রিয়জনকে নিয়ে ভোরের পথে হাঁটুন। পরকালের সঞ্চয় শুরু হোক নিজের পাড়ার মসজিদ
          থেকেই।
        </p>
        <PendingLink href="/pledge" className={buttonClass("gold", "mt-4")}>
          ৪০ দিনের অঙ্গীকার শুরু করুন →
        </PendingLink>
      </section>
    </div>
  );
}
