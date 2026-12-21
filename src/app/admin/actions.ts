"use server";

import { revalidatePath } from "next/cache";
import { getAdminAuthState } from "@/lib/admin/auth.server";
import {
  approveMosque,
  rejectMosque,
  setPledgeModeration,
  writeAuditLog,
} from "@/lib/admin/data.server";
import { nextModerationStatus } from "@/lib/admin/shaping";
import { addMosqueAdmin, removeMosqueAdmin } from "@/lib/mosque-admin/data.server";
import type { ModerationStatus } from "@/types/database";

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
