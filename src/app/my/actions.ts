"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { linkDevicePledge, recordAccountCheckin } from "@/lib/user-account.server";

/** Every action re-checks auth server-side inside the lib functions. */

export async function linkPledgeAction(formData: FormData) {
  await linkDevicePledge({
    participantGroup: String(formData.get("participantGroup") ?? ""),
    startDate: String(formData.get("startDate") ?? ""),
    serialLabel: String(formData.get("serialLabel") ?? "") || null,
    districtCode: String(formData.get("districtCode") ?? "") || null,
  });
  revalidatePath("/my");
}

export async function recordCheckinAction(formData: FormData) {
  await recordAccountCheckin(String(formData.get("prayerDate") ?? ""));
  revalidatePath("/my");
}

export async function logoutAction() {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Already signed out / demo mode: still return to the dashboard.
  }
  redirect("/my");
}
