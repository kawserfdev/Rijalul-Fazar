"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { writeAuditLog } from "@/lib/admin/data.server";
import { getMosqueAdminAuthState } from "@/lib/mosque-admin/auth.server";
import { fetchOwnMosques, updateOwnMosqueInfo } from "@/lib/mosque-admin/data.server";
import { canAccessMosque } from "@/lib/mosque-admin/access";
import {
  dhakaTodayIso,
  isConfirmablePrayerDate,
  PARTICIPANT_GROUPS,
  parseMosqueQrCode,
  verifiedAttendanceSchema,
  volunteerInputSchema,
  type VerifiedCounts,
} from "@/lib/dashboard-functionality";
import {
  createVolunteer,
  recordVerifiedAttendance,
  removeVolunteer,
} from "@/lib/dashboard-functionality.server";

async function requireMosqueAdmin() {
  const auth = await getMosqueAdminAuthState();
  if (auth.status !== "mosque-admin" && auth.status !== "super-admin") {
    throw new Error("প্রবেশাধিকার নেই।");
  }
  return auth;
}

export async function updateMosqueInfoAction(formData: FormData) {
  const auth = await requireMosqueAdmin();
  const id = String(formData.get("id") ?? "");
  const nameBn = String(formData.get("name_bn") ?? "");
  const areaLabelBn = String(formData.get("area_label_bn") ?? "");
  if (id && (await updateOwnMosqueInfo(id, auth.mosqueIds, nameBn, areaLabelBn))) {
    await writeAuditLog(auth.email, "mosque.update-info", "mosque", id);
  }
  revalidatePath("/mosque-admin");
}

/**
 * Mosque-admin confirmed verified attendance. Own-mosque only; the
 * scanned/typed code must match the mosque slug; counts are aggregate
 * by participant group (child = aggregate only). A QR scan alone never
 * reaches here — this action is the admin's explicit confirmation, and
 * the metric stays separate from self-reported check-ins.
 */
export async function recordVerifiedAttendanceAction(formData: FormData) {
  const auth = await requireMosqueAdmin();
  const mosqueId = String(formData.get("mosque_id") ?? "");
  const counts = Object.fromEntries(
    PARTICIPANT_GROUPS.map((group) => [
      group,
      Number(String(formData.get(`count_${group}`) ?? "0")),
    ])
  ) as unknown as VerifiedCounts;
  const parsed = verifiedAttendanceSchema.safeParse({
    mosqueId,
    prayerDate: String(formData.get("prayer_date") ?? ""),
    source: String(formData.get("source") ?? "manual"),
    code: String(formData.get("code") ?? ""),
    counts,
  });

  let notice = "verified-invalid";
  if (
    parsed.success &&
    canAccessMosque(mosqueId, auth.mosqueIds) &&
    isConfirmablePrayerDate(parsed.data.prayerDate, dhakaTodayIso())
  ) {
    const own = await fetchOwnMosques([mosqueId]);
    const mosque = own.find((row) => row.id === mosqueId);
    const codeSlug = parseMosqueQrCode(parsed.data.code);
    if (mosque && codeSlug === mosque.slug) {
      const result = await recordVerifiedAttendance(parsed.data, auth.email);
      if (result === "ok") {
        await writeAuditLog(auth.email, "attendance.verified-confirm", "mosque", mosqueId);
        notice = "verified-saved";
      } else if (result === "migration-pending") {
        notice = "migration-pending";
      }
    }
  }
  revalidatePath("/mosque-admin");
  revalidatePath("/admin");
  redirect(`/mosque-admin?notice=${notice}#verified-${mosqueId}`);
}

/** Add a volunteer to one of the admin's own mosques. */
export async function createOwnVolunteerAction(formData: FormData) {
  const auth = await requireMosqueAdmin();
  const mosqueId = String(formData.get("mosque_id") ?? "");
  const parsed = volunteerInputSchema.safeParse({
    mosqueId: mosqueId || null,
    name: String(formData.get("name") ?? ""),
    roleLabel: String(formData.get("role_label") ?? ""),
    contactPrivate: String(formData.get("contact_private") ?? "").trim() || null,
  });
  let notice = "volunteer-invalid";
  if (parsed.success && mosqueId && canAccessMosque(mosqueId, auth.mosqueIds)) {
    const created = await createVolunteer(parsed.data, auth.email);
    if (created.result === "ok" && created.id) {
      await writeAuditLog(auth.email, "volunteer.create", "volunteer", created.id);
      notice = "volunteer-saved";
    } else {
      notice = created.result === "migration-pending" ? "migration-pending" : "volunteer-invalid";
    }
  }
  revalidatePath("/mosque-admin");
  revalidatePath("/admin");
  redirect(`/mosque-admin?notice=${notice}#calendar`);
}

/** Remove a volunteer from one of the admin's own mosques only. */
export async function removeOwnVolunteerAction(formData: FormData) {
  const auth = await requireMosqueAdmin();
  const id = String(formData.get("id") ?? "");
  let notice = "volunteer-invalid";
  if (id) {
    const result = await removeVolunteer(id, auth.mosqueIds);
    if (result === "ok") {
      await writeAuditLog(auth.email, "volunteer.remove", "volunteer", id);
      notice = "volunteer-removed";
    } else if (result === "migration-pending") {
      notice = "migration-pending";
    }
  }
  revalidatePath("/mosque-admin");
  revalidatePath("/admin");
  redirect(`/mosque-admin?notice=${notice}#calendar`);
}
