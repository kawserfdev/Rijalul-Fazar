"use server";

import { revalidatePath } from "next/cache";
import { writeAuditLog } from "@/lib/admin/data.server";
import { getMosqueAdminAuthState } from "@/lib/mosque-admin/auth.server";
import { updateOwnMosqueInfo } from "@/lib/mosque-admin/data.server";

export async function updateMosqueInfoAction(formData: FormData) {
  const auth = await getMosqueAdminAuthState();
  if (auth.status !== "mosque-admin" && auth.status !== "super-admin") {
    throw new Error("প্রবেশাধিকার নেই।");
  }
  const id = String(formData.get("id") ?? "");
  const nameBn = String(formData.get("name_bn") ?? "");
  const areaLabelBn = String(formData.get("area_label_bn") ?? "");
  if (id && (await updateOwnMosqueInfo(id, auth.mosqueIds, nameBn, areaLabelBn))) {
    await writeAuditLog(auth.email, "mosque.update-info", "mosque", id);
  }
  revalidatePath("/mosque-admin");
}
