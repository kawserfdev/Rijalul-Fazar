# Rijalul Fajr (রিজালুল ফজর)

**রিজালুল ফজর** একটি কমিউনিটি-ভিত্তিক ডিজিটাল প্ল্যাটফর্ম, যা মসজিদ, অভিভাবক, আয়োজক, শিশু-কিশোর এবং তরুণদের নিরাপদ ও নিয়মিত ফজরের নামাজের অভ্যাস গড়ে তুলতে সহায়তা করে।

**Rijalul Fajr** is a Bangla-first, mobile-first, apolitical, and privacy-conscious community platform helping mosques, parents, organizers, children, teenagers, and youth build a safe and consistent Fajr prayer habit.

## Project Status

- **Current Phase:** Milestone 1 — MVP feature layer on the Phase 1A/1B/1C foundation
- **Implemented:**
  - Governance & hygiene baseline (`PROJECT_RULES.md`, `README.md`, `.gitignore`).
  - Next.js App Router with strict TypeScript, Tailwind CSS, ESLint, Prettier, and Vitest.
  - Bangla-first mobile-first shell (`lang="bn"`, `Noto Sans Bengali`, `line-height: 1.7`, skip-to-content link, `44px` minimum touch targets, `SafeNoticeBanner`, reusable `StatusState`, global `loading.tsx`/`error.tsx`/`not-found.tsx`, header navigation).
  - Phase 1B: Supabase browser/server client separation, allow-listed server RPC writer, `.env.example`, environment validation, Zod validation schemas with preset-only pledge labels, HMAC dedupe hashing, and security/rate-limit utilities.
  - Phase 1C: PostgreSQL migrations, Row Level Security policies, public read views, and `submit_public_pledge` / `submit_self_reported_checkin` RPCs under `supabase/migrations/`. Migrations `20261210000100`–`20261210000400` were applied to the live Supabase project and verified on 2026-12-20 (RLS enabled, anon raw-table reads denied).
  - MVP features: **FajrKit** (`/fajrkit`, client-side poster PNG + print-ready attendance sheet), **40-day pledge** (`/pledge`, preset labels only, serial card), **self-reported check-in** (`/checkin`, 64 districts, aggregate-only totals), and **verified mosque list + moderation submission** (`/mosques`, honest empty state).
  - Go-live code: VERCEL_ENV-aware write guardrail with a deliberate `ALLOW_PUBLIC_WRITES=true` production switch, distributed PostgreSQL fixed-window rate limiting (`check_rate_limit` RPC, HMAC-hashed keys only, fail-closed), and mosque submission persistence (`submit_mosque_submission` RPC; pending + inactive until moderation, organizer contact in the private schema only). Migration `20261220000100_rate_limit_and_mosque_submission.sql` was **applied to the live Supabase project and verified on 2026-12-20** (RLS enabled on both new tables, RPCs owned by `rf_rpc_definer`, anon reads of `app_private` denied).
  - Bot protection code: env-gated Cloudflare Turnstile on pledge/check-in/mosque submission (explicit-render widget, no new dependency; server verifies via siteverify before rate limiting, fails closed). Active only when both `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are set — **keys not yet configured**, so current behaviour is unchanged until they are added and the site is redeployed.
  - Minimal `GET /api/health` endpoint (`status`, `timestamp` only).
  - GitHub Actions CI workflow (`.github/workflows/ci.yml`) with secret scanning, lint, typecheck, unit/integration tests, and production build checks.
- **Demo mode:** Without Supabase env vars, pledge/check-in/mosque submission run in clearly-labelled in-memory demo mode (preview serials, data resets on restart, no invented counts presented as real).
- **Write guardrail:** In Supabase mode, public writes are allowed in local dev and Vercel Preview (`VERCEL_ENV=preview|development`). In production they stay blocked (503) until `ALLOW_PUBLIC_WRITES` is set to exactly `true` — a deliberate go-live decision. Turnstile bot protection (above) should be keyed and verified in Preview before relying on it in production.
- **Planned (Not Yet Implemented):** Wake-Up Chain, Mosque QR Attendance, Parent Safety Guidance hub, Transparent Sponsor Board, Organizer Dashboard, moderation backend UI, authoritative upazila registry, and the mobile app.
- **Not yet verified:** Visual Bangla typography and canvas poster/card rendering in a real browser; end-to-end pledge/check-in/mosque writes in Vercel Preview.

## Local Development & Verification Commands

```bash
npm install
npm run dev               # Start local Next.js development server
npm run lint              # Run ESLint
npm run typecheck         # Run TypeScript strict type checking
npm run test:unit         # Run Vitest unit tests
npm run test:integration  # Run Vitest integration tests
npm run build             # Verify production build
```

No Supabase account or `.env` file is required to run or build the MVP; it runs in labelled demo mode. To use Supabase, copy `.env.example` to `.env.local`, fill in your own project values, and apply the migrations in `supabase/migrations/` in order.

## Core Principles

All work in this repository is governed by [`PROJECT_RULES.md`](./PROJECT_RULES.md). Non-negotiable highlights:

- **Child Safety First:** Never collect or publish children's photos, phone numbers, home addresses, precise routes, or public child profiles. Children attend the mosque with a guardian.
- **No Shaming or Individual Leaderboards:** Prefer aggregate district/upazila participation and positive encouragement over public individual prayer rankings.
- **Honest Data:** Clearly separate self-reported check-ins from verified mosque attendance; never fabricate counts or verification status.
- **Strictly Apolitical:** No political parties, groups, or slogans.
- **Bangla-First & Mobile-First:** Design primarily for Bangla-speaking mobile users with clean typography and accessible layouts.

## Repository Hygiene & Secret-Protection Practices

1. **Never commit secrets:** Keep `.env`, `.env.local`, API keys, Supabase service-role keys, tokens, and private keys strictly out of Git.
2. **Use `.env.example` for templates only:** Document required keys in `.env.example` using empty or fake placeholder values only.
3. **Never expose privileged keys in client code:** Supabase `service_role` keys must never appear in browser bundles, client components, logs, or screenshots.
4. **Preserve Git history:** Never force-push or rewrite shared history on `main`.
5. **Review before commit/deploy:** Summarize changes, risks, and executed checks before committing or deploying.
