"use server";

import { revalidatePath } from "next/cache";
import { getAdminAuthState } from "@/lib/admin/auth.server";
import {
  approveMosque,
  createMosqueManually,
  rejectMosque,
  setMosqueActive,
  setPledgeModeration,
  updateMosqueDetails,
  writeAuditLog,
} from "@/lib/admin/data.server";
import { DISTRICTS } from "@/lib/districts";
import { isValidJamaatTime } from "@/lib/admin/shaping";
import { nextModerationStatus } from "@/lib/admin/shaping";
import { addMosqueAdmin, removeMosqueAdmin } from "@/lib/mosque-admin/data.server";
import type { ModerationStatus } from "@/types/database";
import { validateCampaignInput, validateSponsorInput } from "@/lib/admin/phase2";
import { decideModerationItem } from "@/lib/moderation-inbox.server";
import { isModerationDecision, isModerationTable } from "@/lib/moderation-inbox";
import {
  createSponsor,
  deleteSponsor,
  saveCampaign,
  updateSponsor,
} from "@/lib/admin/phase2.server";

async function requireAdmin(): Promise<string> {
  const auth = await getAdminAuthState();
  if (auth.status !== "admin") {
    throw new Error("প্রবেশাধিকার নেই।");
  }
  return auth.email;
}

export async function approveMosqueAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (id && (await approveMosque(id))) {
    await writeAuditLog(email, "mosque.approve", "mosque", id);
  }
  revalidatePath("/admin");
}

export async function rejectMosqueAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (id && (await rejectMosque(id))) {
    await writeAuditLog(email, "mosque.reject", "mosque", id);
  }
  revalidatePath("/admin");
}

export async function togglePledgeModerationAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const current = String(formData.get("current") ?? "visible") as ModerationStatus;
  const next = nextModerationStatus(current);
  if (id && next !== "removed" && (await setPledgeModeration(id, next))) {
    await writeAuditLog(email, `pledge.${next}`, "pledge", id);
  }
  revalidatePath("/admin");
}

export async function inviteMosqueAdminAction(formData: FormData) {
  const email = await requireAdmin();
  const mosqueId = String(formData.get("mosque_id") ?? "");
  const inviteEmail = String(formData.get("email") ?? "");
  if (mosqueId && inviteEmail && (await addMosqueAdmin(mosqueId, inviteEmail, email))) {
    await writeAuditLog(email, "mosque-admin.invite", "mosque", mosqueId);
  }
  revalidatePath("/admin");
}

export async function removeMosqueAdminAction(formData: FormData) {
  const email = await requireAdmin();
  const mosqueId = String(formData.get("mosque_id") ?? "");
  const targetEmail = String(formData.get("email") ?? "");
  if (mosqueId && targetEmail && (await removeMosqueAdmin(mosqueId, targetEmail))) {
    await writeAuditLog(email, "mosque-admin.remove", "mosque", mosqueId);
  }
  revalidatePath("/admin");
}

export async function updateMosqueAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const nameBn = String(formData.get("name_bn") ?? "").trim();
  const area = String(formData.get("area_label_bn") ?? "").trim();
  const jamaat = String(formData.get("fajr_jamaat_time") ?? "").trim();
  if (id && nameBn.length >= 2 && (!jamaat || isValidJamaatTime(jamaat))) {
    if (await updateMosqueDetails(id, nameBn, area, jamaat)) {
      await writeAuditLog(email, "mosque.update", "mosque", id);
    }
  }
  revalidatePath("/admin");
  revalidatePath("/mosques");
}

export async function toggleMosqueActiveAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (id && (await setMosqueActive(id, active))) {
    await writeAuditLog(email, active ? "mosque.activate" : "mosque.deactivate", "mosque", id);
  }
  revalidatePath("/admin");
  revalidatePath("/mosques");
}

export async function createMosqueAction(formData: FormData) {
  const email = await requireAdmin();
  const nameBn = String(formData.get("name_bn") ?? "").trim();
  const nameEn = String(formData.get("name_en") ?? "").trim();
  const districtCode = String(formData.get("district_code") ?? "");
  const upazilaCode = String(formData.get("upazila_code") ?? "")
    .trim()
    .toLowerCase();
  const area = String(formData.get("area_label_bn") ?? "").trim();
  const verified = String(formData.get("verified") ?? "") === "on";
  const validDistrict = DISTRICTS.some((d) => d.code === districtCode);
  if (nameBn.length >= 2 && validDistrict && /^[a-z0-9_-]{2,60}$/.test(upazilaCode)) {
    const id = await createMosqueManually({
      nameBn,
      nameEn,
      districtCode,
      upazilaCode,
      areaLabelBn: area,
      verified,
    });
    if (id) await writeAuditLog(email, "mosque.create", "mosque", id);
  }
  revalidatePath("/admin");
  revalidatePath("/mosques");
}

export async function saveCampaignAction(formData: FormData) {
  const email = await requireAdmin();
  const input = validateCampaignInput({
    title: String(formData.get("title") ?? ""),
    announcement: String(formData.get("announcement") ?? ""),
    startDate: String(formData.get("start_date") ?? ""),
    endDate: String(formData.get("end_date") ?? ""),
    isActive: String(formData.get("is_active") ?? "") === "on",
  });
  if (input) {
    const id = await saveCampaign(input);
    if (id)
      await writeAuditLog(
        email,
        input.isActive ? "campaign.activate" : "campaign.save",
        "campaign",
        id
      );
  }
  revalidatePath("/admin");
  revalidatePath("/");
}

export async function createSponsorAction(formData: FormData) {
  const email = await requireAdmin();
  const input = validateSponsorInput({
    name: String(formData.get("name") ?? ""),
    note: String(formData.get("note") ?? ""),
    amount: String(formData.get("amount_bdt") ?? ""),
    isActive: String(formData.get("is_active") ?? "") === "on",
  });
  if (input) {
    const id = await createSponsor(input);
    if (id) await writeAuditLog(email, "sponsor.create", "sponsor", id);
  }
  revalidatePath("/admin");
  revalidatePath("/sponsors");
}

export async function updateSponsorAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const input = validateSponsorInput({
    name: String(formData.get("name") ?? ""),
    note: String(formData.get("note") ?? ""),
    amount: String(formData.get("amount_bdt") ?? ""),
    isActive: String(formData.get("is_active") ?? "") === "on",
  });
  if (id && input && (await updateSponsor(id, input))) {
    await writeAuditLog(email, "sponsor.update", "sponsor", id);
  }
  revalidatePath("/admin");
  revalidatePath("/sponsors");
}

export async function deleteSponsorAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (id && (await deleteSponsor(id))) {
    await writeAuditLog(email, "sponsor.delete", "sponsor", id);
  }
  revalidatePath("/admin");
  revalidatePath("/sponsors");
}

export async function decideModerationAction(formData: FormData) {
  const email = await requireAdmin();
  const table = String(formData.get("table") ?? "");
  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (isModerationTable(table) && id && isModerationDecision(decision)) {
    if (await decideModerationItem(table, id, decision)) {
      await writeAuditLog(email, `moderation.${decision}`, table, id);
    }
  }
  revalidatePath("/admin");
}
