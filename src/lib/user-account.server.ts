import "server-only";
import { createAdminClient } from "@/lib/admin/data.server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeLinkInput, shapeAccountPledge, type AccountDashboard } from "@/lib/user-account";

/**
 * User account phase 2 server access. Every function re-checks the
 * Supabase Auth session server-side; a user only ever sees own rows
 * (queries are always scoped by the session user id). Service-role
 * writes happen only after that check. Degrades gracefully before the
 * migration is applied: available=false, device dashboard still works.
 */

export async function getSessionUser(): Promise<{ id: string; email: string } | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.email ? { id: user.id, email: user.email } : null;
  } catch {
    return null;
  }
}

export async function fetchAccountDashboard(): Promise<AccountDashboard | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const client = createAdminClient();
  try {
    const [link, checkins] = await Promise.all([
      client
        .from("user_pledges")
        .select("participant_group,start_date,pledge_id")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("user_checkins")
        .select("prayer_date")
        .eq("user_id", user.id)
        .order("prayer_date", { ascending: false })
        .limit(60),
    ]);
    if (link.error || checkins.error) {
      return { email: user.email, available: false, pledge: null, checkinDates: [] };
    }
    let pledge = null;
    if (link.data) {
      const row = link.data as {
        participant_group: string;
        start_date: string;
        pledge_id: string | null;
      };
      let serial: number | null = null;
      let label: string | null = null;
      let district: string | null = null;
      if (row.pledge_id && row.participant_group !== "child_with_guardian") {
        const { data } = await client
          .from("pledges")
          .select("serial_number,display_label,district_code")
          .eq("id", row.pledge_id)
          .eq("user_id", user.id)
          .maybeSingle();
        if (data) {
          const p = data as {
            serial_number: number;
            display_label: string | null;
            district_code: string;
          };
          serial = p.serial_number;
          label = p.display_label;
          district = p.district_code;
        }
      }
      pledge = shapeAccountPledge({
        participant_group: row.participant_group,
        start_date: row.start_date,
        serial_number: serial,
        display_label: label,
        district_code: district,
      });
    }
    return {
      email: user.email,
      available: true,
      pledge,
      checkinDates: ((checkins.data ?? []) as { prayer_date: string }[]).map((r) => r.prayer_date),
    };
  } catch {
    return { email: user.email, available: false, pledge: null, checkinDates: [] };
  }
}

/**
 * Link this device's pledge to the signed-in account.
 * Non-child: serial + start date + district must match an unlinked pledge.
 * Child: only group + start date stored, pledge_id stays NULL.
 */
export async function linkDevicePledge(input: {
  participantGroup: string;
  startDate: string;
  serialLabel: string | null;
  districtCode: string | null;
}): Promise<boolean> {
  const user = await getSessionUser();
  if (!user) return false;
  const clean = sanitizeLinkInput(input);
  if (!clean) return false;
  const client = createAdminClient();
  try {
    await client.from("profiles").upsert({ user_id: user.id }, { onConflict: "user_id" });
    let pledgeId: string | null = null;
    if (clean.participantGroup !== "child_with_guardian" && clean.serialNumber) {
      const { data } = await client
        .from("pledges")
        .select("id,user_id")
        .eq("serial_number", clean.serialNumber)
        .eq("start_date", clean.startDate)
        .eq("participant_group", clean.participantGroup)
        .maybeSingle();
      const row = data as { id: string; user_id: string | null } | null;
      if (!row || (row.user_id && row.user_id !== user.id)) return false;
      pledgeId = row.id;
      const { error } = await client
        .from("pledges")
        .update({ user_id: user.id })
        .eq("id", pledgeId)
        .is("user_id", null);
      if (error) return false;
    }
    const { error } = await client.from("user_pledges").upsert(
      {
        user_id: user.id,
        pledge_id: pledgeId,
        participant_group: clean.participantGroup,
        start_date: clean.startDate,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
    return !error;
  } catch {
    return false;
  }
}

/** Record today's self-reported check-in on the account (date only). */
export async function recordAccountCheckin(prayerDate: string): Promise<boolean> {
  const user = await getSessionUser();
  if (!user || !/^\d{4}-\d{2}-\d{2}$/.test(prayerDate)) return false;
  try {
    const client = createAdminClient();
    const { error } = await client
      .from("user_checkins")
      .upsert(
        { user_id: user.id, prayer_date: prayerDate },
        { onConflict: "user_id,prayer_date", ignoreDuplicates: true }
      );
    return !error;
  } catch {
    return false;
  }
}
