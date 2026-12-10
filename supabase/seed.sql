-- Rijalul Fajr (রিজালুল ফজর) — SYNTHETIC PREVIEW/LOCAL SEED DATA ONLY
-- WARNING: Never run this seed file against a production database.
-- Contains strictly synthetic test fixtures: zero real users, zero personal data,
-- and zero public child entries.

-- 1. Synthetic mosques (active verified/pending/unverified + 1 inactive for filter tests)
INSERT INTO public.mosques (
  id,
  slug,
  name_bn,
  name_en,
  district_code,
  upazila_code,
  area_label_bn,
  verification_status,
  verified_at,
  is_active
)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'sample-baitul-aman-dhaka',
    'নমুনা বাইতুল আমান জামে মসজিদ',
    'Sample Baitul Aman Jame Mosque',
    'dhaka',
    'dhanmondi',
    'ধানমন্ডি (নমুনা)',
    'verified',
    '2026-12-01T00:00:00Z',
    true
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'sample-nur-masjid-chattogram',
    'নমুনা নূর জামে মসজিদ',
    'Sample Nur Jame Mosque',
    'chattogram',
    'panchlaish',
    'পাঁচলাইশ (নমুনা)',
    'pending',
    NULL,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'sample-taqwa-masjid-sylhet',
    'নমুনা তাকওয়া মসজিদ',
    'Sample Taqwa Mosque',
    'sylhet',
    'sylhet_sadar',
    'সদর (নমুনা)',
    'unverified',
    NULL,
    true
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'sample-inactive-masjid-dhaka',
    'নমুনা নিষ্ক্রিয় মসজিদ',
    'Sample Inactive Mosque',
    'dhaka',
    'dhanmondi',
    'ধানমন্ডি (নিষ্ক্রিয়)',
    'unverified',
    NULL,
    false
  )
ON CONFLICT (slug) DO NOTHING;

-- 2. Synthetic pledges (2 approved public non-child, 1 private non-child,
--    1 hidden non-child, and 1 private child_with_guardian excluded from public wall)
INSERT INTO public.pledges (
  display_label,
  participant_group,
  guardian_confirmed,
  district_code,
  upazila_code,
  mosque_id,
  start_date,
  dedupe_hash,
  is_public_wall_visible,
  moderation_status
)
VALUES
  (
    'মসজিদমুখী তরুণ',
    'youth',
    false,
    'dhaka',
    'dhanmondi',
    '11111111-1111-4111-8111-111111111101',
    '2026-12-10',
    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    true,
    'visible'
  ),
  (
    'সচেতন অভিভাবক',
    'guardian',
    false,
    'chattogram',
    'panchlaish',
    '11111111-1111-4111-8111-111111111102',
    '2026-12-10',
    'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    true,
    'visible'
  ),
  (
    NULL,
    'adult',
    false,
    'sylhet',
    'sylhet_sadar',
    NULL,
    '2026-12-10',
    'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    false,
    'visible'
  ),
  (
    'ভোরের সাথী',
    'teen',
    false,
    'dhaka',
    'dhanmondi',
    NULL,
    '2026-12-10',
    'dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
    true,
    'hidden'
  ),
  (
    NULL,
    'child_with_guardian',
    true,
    'dhaka',
    'dhanmondi',
    NULL,
    '2026-12-10',
    'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
    false,
    'visible'
  )
ON CONFLICT (start_date, dedupe_hash) DO NOTHING;

-- 3. Synthetic aggregate stats (one below threshold < 5 to verify suppression,
--    one above threshold >= 5 to verify visible display; verified_mosque_count = 0)
INSERT INTO public.district_daily_stats (
  prayer_date,
  district_code,
  upazila_code,
  self_reported_count,
  verified_mosque_count
)
VALUES
  ('2026-12-10', 'dhaka', 'dhanmondi', 7, 0),
  ('2026-12-10', 'chattogram', 'panchlaish', 3, 0)
ON CONFLICT (prayer_date, district_code, upazila_code) DO NOTHING;
