/**
 * Supabase PostgreSQL schema contract for Rijalul Fajr (রিজালুল ফজর).
 *
 * NOTE: Migrations 20261210000100–20261210000400 were applied to the live
 * Supabase project and verified on 2026-12-20. Migration
 * 20261220000100 (distributed rate limiting + mosque submission) is written
 * but NOT yet applied; its RPC types below describe the intended contract.
 * Never add columns for children's photos, phone numbers, home addresses,
 * precise routes, birthdates, or public individual profiles.
 */

export type MosqueVerificationStatus = "unverified" | "pending" | "verified";
export type CheckinVerificationType = "self_reported" | "verified_mosque";
export type ParticipantGroup = "child_with_guardian" | "teen" | "youth" | "adult" | "guardian";
export type ModerationStatus = "visible" | "hidden" | "removed";

export type SubmitPublicPledgeArgs = {
  p_display_label: string | null;
  p_participant_group: ParticipantGroup;
  p_guardian_confirmed: boolean;
  p_district_code: string;
  p_upazila_code: string | null;
  p_mosque_id: string | null;
  p_dedupe_hash: string;
  p_is_public_wall_visible: boolean;
};

export type SubmitPublicPledgeResult = {
  serial_number: number;
  start_date: string;
};

export type SubmitSelfReportedCheckinArgs = {
  p_district_code: string;
  p_upazila_code: string;
  p_mosque_id: string | null;
  p_pledge_id: string | null;
  p_dedupe_hash: string;
};

export type SubmitSelfReportedCheckinResult = {
  prayer_date: string;
  district_code: string;
  verification_type: "self_reported";
};

/** Distributed fixed-window rate-limit RPC (migration 20261220000100, not yet applied). */
export type CheckRateLimitArgs = {
  p_scope: string;
  /** HMAC-SHA256 hash of the client key; raw tokens/contacts/IPs are never sent. */
  p_key_hash: string;
  p_limit: number;
  p_window_seconds: number;
};

export type CheckRateLimitResult = {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
};

/** Mosque moderation submission RPC (migration 20261220000100, not yet applied). */
export type SubmitMosqueSubmissionArgs = {
  p_name_bn: string;
  p_district_code: string;
  p_upazila_code: string;
  p_area_label_bn: string | null;
  /** Private moderation data; stored only in app_private, never returned publicly. */
  p_organizer_contact: string;
};

export type SubmitMosqueSubmissionResult = {
  submission_status: "pending_moderation";
  already_submitted: boolean;
};

export type Database = {
  public: {
    Tables: {
      mosques: {
        Row: {
          id: string;
          slug: string;
          name_bn: string;
          name_en: string | null;
          district_code: string;
          upazila_code: string;
          area_label_bn: string | null;
          verification_status: MosqueVerificationStatus;
          verified_at: string | null;
          is_active: boolean;
          fajr_jamaat_time: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name_bn: string;
          name_en?: string | null;
          district_code: string;
          upazila_code: string;
          area_label_bn?: string | null;
          verification_status?: MosqueVerificationStatus;
          verified_at?: string | null;
          is_active?: boolean;
          fajr_jamaat_time?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name_bn?: string;
          name_en?: string | null;
          district_code?: string;
          upazila_code?: string;
          area_label_bn?: string | null;
          verification_status?: MosqueVerificationStatus;
          verified_at?: string | null;
          is_active?: boolean;
          fajr_jamaat_time?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      pledges: {
        Row: {
          id: string;
          serial_number: number;
          display_label: string | null;
          participant_group: ParticipantGroup;
          guardian_confirmed: boolean;
          district_code: string;
          upazila_code: string | null;
          mosque_id: string | null;
          pledge_days: number;
          start_date: string;
          dedupe_hash: string;
          is_public_wall_visible: boolean;
          moderation_status: ModerationStatus;
          removed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          serial_number?: never;
          display_label?: string | null;
          participant_group: ParticipantGroup;
          guardian_confirmed?: boolean;
          district_code: string;
          upazila_code?: string | null;
          mosque_id?: string | null;
          pledge_days?: number;
          start_date?: string;
          dedupe_hash: string;
          is_public_wall_visible?: boolean;
          moderation_status?: ModerationStatus;
          removed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          serial_number?: never;
          display_label?: string | null;
          participant_group?: ParticipantGroup;
          guardian_confirmed?: boolean;
          district_code?: string;
          upazila_code?: string | null;
          mosque_id?: string | null;
          pledge_days?: number;
          start_date?: string;
          dedupe_hash?: string;
          is_public_wall_visible?: boolean;
          moderation_status?: ModerationStatus;
          removed_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pledges_mosque_id_fkey";
            columns: ["mosque_id"];
            isOneToOne: false;
            referencedRelation: "mosques";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_checkins: {
        Row: {
          id: string;
          prayer_date: string;
          district_code: string;
          upazila_code: string;
          mosque_id: string | null;
          pledge_id: string | null;
          verification_type: CheckinVerificationType;
          dedupe_hash: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          prayer_date?: string;
          district_code: string;
          upazila_code?: string;
          mosque_id?: string | null;
          pledge_id?: string | null;
          verification_type?: CheckinVerificationType;
          dedupe_hash: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          prayer_date?: string;
          district_code?: string;
          upazila_code?: string;
          mosque_id?: string | null;
          pledge_id?: string | null;
          verification_type?: CheckinVerificationType;
          dedupe_hash?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_checkins_mosque_id_fkey";
            columns: ["mosque_id"];
            isOneToOne: false;
            referencedRelation: "mosques";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "daily_checkins_pledge_id_fkey";
            columns: ["pledge_id"];
            isOneToOne: false;
            referencedRelation: "pledges";
            referencedColumns: ["id"];
          },
        ];
      };
      district_daily_stats: {
        Row: {
          prayer_date: string;
          district_code: string;
          upazila_code: string;
          self_reported_count: number;
          verified_mosque_count: number;
          updated_at: string;
        };
        Insert: {
          prayer_date: string;
          district_code: string;
          upazila_code?: string;
          self_reported_count?: number;
          verified_mosque_count?: number;
          updated_at?: string;
        };
        Update: {
          prayer_date?: string;
          district_code?: string;
          upazila_code?: string;
          self_reported_count?: number;
          verified_mosque_count?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_pledge_wall: {
        Row: {
          serial_number: number;
          public_label: string;
          participant_group: ParticipantGroup;
          district_code: string;
          upazila_code: string | null;
          start_date: string;
          created_at: string;
        };
        Relationships: [];
      };
      public_district_daily_stats: {
        Row: {
          prayer_date: string;
          district_code: string;
          upazila_code: string;
          self_reported_display_count: number | null;
          self_reported_suppressed: boolean;
          verified_mosque_display_count: number | null;
          verified_mosque_suppressed: boolean;
        };
        Relationships: [];
      };
      public_mosques: {
        Row: {
          id: string;
          slug: string;
          name_bn: string;
          name_en: string | null;
          district_code: string;
          upazila_code: string;
          area_label_bn: string | null;
          verification_status: MosqueVerificationStatus;
          verified_at: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      submit_public_pledge: {
        Args: SubmitPublicPledgeArgs;
        Returns: SubmitPublicPledgeResult[];
      };
      submit_self_reported_checkin: {
        Args: SubmitSelfReportedCheckinArgs;
        Returns: SubmitSelfReportedCheckinResult[];
      };
      check_rate_limit: {
        Args: CheckRateLimitArgs;
        Returns: CheckRateLimitResult[];
      };
      submit_mosque_submission: {
        Args: SubmitMosqueSubmissionArgs;
        Returns: SubmitMosqueSubmissionResult[];
      };
    };
    Enums: {
      mosque_verification_status: MosqueVerificationStatus;
      checkin_verification_type: CheckinVerificationType;
      participant_group: ParticipantGroup;
      moderation_status: ModerationStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
