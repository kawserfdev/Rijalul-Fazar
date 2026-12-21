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
