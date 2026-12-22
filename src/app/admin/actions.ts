"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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
  fetchLatestCampaign,
  fetchSponsors,
  saveCampaign,
  updateSponsor,
} from "@/lib/admin/phase2.server";
import {
  announcementInputSchema,
  dhakaLocalToIso,
  sponsorLogoFileError,
  volunteerInputSchema,
} from "@/lib/dashboard-functionality";
import {
  createAnnouncement,
  createVolunteer,
  deleteAnnouncement,
  removeVolunteer,
  setSponsorLogoUrl,
  uploadSponsorLogo,
} from "@/lib/dashboard-functionality.server";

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
    scheduledAtLocal: String(formData.get("scheduled_at") ?? ""),
  });
  let notice = "announcement-invalid";
  if (input) {
    const id = await saveCampaign(input);
    if (id) {
      await writeAuditLog(
        email,
        input.isActive ? "campaign.activate" : "campaign.save",
        "campaign",
        id
      );
      notice = "campaign-saved";
      if (input.scheduledAt) {
        // Honest degradation: if scheduled_at did not persist, the
        // migration has not been applied yet.
        const saved = await fetchLatestCampaign();
        if (!saved?.scheduled_at) notice = "migration-pending";
      }
    } else {
      notice = "migration-pending";
    }
  }
  revalidatePath("/admin");
  revalidatePath("/");
  redirect(`/admin?notice=${notice}#campaign`);
}

export async function createSponsorAction(formData: FormData) {
  const email = await requireAdmin();
  const input = validateSponsorInput({
    name: String(formData.get("name") ?? ""),
    note: String(formData.get("note") ?? ""),
    amount: String(formData.get("amount_bdt") ?? ""),
    isActive: String(formData.get("is_active") ?? "") === "on",
    logoUrl: String(formData.get("logo_url") ?? ""),
  });
  let notice = "logo-invalid";
  if (input) {
    const id = await createSponsor(input);
    if (id) {
      await writeAuditLog(email, "sponsor.create", "sponsor", id);
      notice = "sponsor-saved";
      if (input.logoUrl) {
        const saved = (await fetchSponsors(false)).find((row) => row.id === id);
        if (!saved?.logo_url) notice = "migration-pending";
      }
    } else {
      notice = "migration-pending";
    }
  }
  revalidatePath("/admin");
  revalidatePath("/sponsors");
  redirect(`/admin?notice=${notice}#sponsors`);
}

export async function updateSponsorAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const input = validateSponsorInput({
    name: String(formData.get("name") ?? ""),
    note: String(formData.get("note") ?? ""),
    amount: String(formData.get("amount_bdt") ?? ""),
    isActive: String(formData.get("is_active") ?? "") === "on",
    logoUrl: String(formData.get("logo_url") ?? ""),
  });
  let notice = "logo-invalid";
  if (id && input && (await updateSponsor(id, input))) {
    await writeAuditLog(email, "sponsor.update", "sponsor", id);
    notice = "sponsor-saved";
    if (input.logoUrl) {
      const saved = (await fetchSponsors(false)).find((row) => row.id === id);
      if (!saved?.logo_url) notice = "migration-pending";
    }
  }
  revalidatePath("/admin");
  revalidatePath("/sponsors");
  redirect(`/admin?notice=${notice}#sponsors`);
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

/** Sponsor logo upload to Supabase Storage (Super Admin only). */
export async function uploadSponsorLogoAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const file = formData.get("logo_file");
  let notice = "logo-invalid";
  if (id && file instanceof File && file.size > 0 && !sponsorLogoFileError(file)) {
    const uploaded = await uploadSponsorLogo(id, file);
    if (uploaded.result === "ok" && uploaded.publicUrl) {
      const saved = await setSponsorLogoUrl(id, uploaded.publicUrl);
      if (saved === "ok") {
        await writeAuditLog(email, "sponsor.logo-upload", "sponsor", id);
        notice = "logo-saved";
      } else {
        notice = saved === "migration-pending" ? "migration-pending" : "logo-invalid";
      }
    } else {
      notice = uploaded.result === "migration-pending" ? "migration-pending" : "logo-invalid";
    }
  }
  revalidatePath("/admin");
  revalidatePath("/sponsors");
  redirect(`/admin?notice=${notice}#sponsors`);
}

/** Scheduled announcement create (Super Admin only). */
export async function createAnnouncementAction(formData: FormData) {
  const email = await requireAdmin();
  const scheduledLocal = String(formData.get("scheduled_at") ?? "").trim();
  const scheduledAtIso = scheduledLocal
    ? dhakaLocalToIso(scheduledLocal)
    : new Date().toISOString();
  const parsed = announcementInputSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    body: String(formData.get("body") ?? ""),
    scheduledAtIso: scheduledAtIso ?? "",
    isActive: String(formData.get("is_active") ?? "") === "on",
  });
  let notice = "announcement-invalid";
  if (parsed.success) {
    const created = await createAnnouncement(parsed.data, email);
    if (created.result === "ok" && created.id) {
      await writeAuditLog(email, "announcement.create", "announcement", created.id);
      notice = "announcement-saved";
    } else {
      notice =
        created.result === "migration-pending" ? "migration-pending" : "announcement-invalid";
    }
  }
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/mosque-admin");
  redirect(`/admin?notice=${notice}#campaign`);
}

export async function deleteAnnouncementAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  let notice = "announcement-invalid";
  if (id) {
    const result = await deleteAnnouncement(id);
    if (result === "ok") {
      await writeAuditLog(email, "announcement.delete", "announcement", id);
      notice = "announcement-removed";
    } else if (result === "migration-pending") {
      notice = "migration-pending";
    }
  }
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/mosque-admin");
  redirect(`/admin?notice=${notice}#campaign`);
}

/** Volunteer add (Super Admin; mosque optional = central volunteer). */
export async function createVolunteerAction(formData: FormData) {
  const email = await requireAdmin();
  const mosqueIdRaw = String(formData.get("mosque_id") ?? "").trim();
  const parsed = volunteerInputSchema.safeParse({
    mosqueId: mosqueIdRaw || null,
    name: String(formData.get("name") ?? ""),
    roleLabel: String(formData.get("role_label") ?? ""),
    contactPrivate: String(formData.get("contact_private") ?? "").trim() || null,
  });
  let notice = "volunteer-invalid";
  if (parsed.success) {
    const created = await createVolunteer(parsed.data, email);
    if (created.result === "ok" && created.id) {
      await writeAuditLog(email, "volunteer.create", "volunteer", created.id);
      notice = "volunteer-saved";
    } else {
      notice = created.result === "migration-pending" ? "migration-pending" : "volunteer-invalid";
    }
  }
  revalidatePath("/admin");
  revalidatePath("/mosque-admin");
  redirect(`/admin?notice=${notice}#calendar`);
}

export async function removeVolunteerAction(formData: FormData) {
  const email = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  let notice = "volunteer-invalid";
  if (id) {
    const result = await removeVolunteer(id);
    if (result === "ok") {
      await writeAuditLog(email, "volunteer.remove", "volunteer", id);
      notice = "volunteer-removed";
    } else if (result === "migration-pending") {
      notice = "migration-pending";
    }
  }
  revalidatePath("/admin");
  revalidatePath("/mosque-admin");
  redirect(`/admin?notice=${notice}#calendar`);
}
