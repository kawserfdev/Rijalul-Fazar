# Rijalul Fajr (রিজালুল ফজর)

**রিজালুল ফজর** একটি কমিউনিটি-ভিত্তিক ডিজিটাল প্ল্যাটফর্ম, যা মসজিদ, অভিভাবক, আয়োজক, শিশু-কিশোর এবং তরুণদের নিরাপদ ও নিয়মিত ফজরের নামাজের অভ্যাস গড়ে তুলতে সহায়তা করে।

**Rijalul Fajr** is a Bangla-first, mobile-first, apolitical, and privacy-conscious community platform helping mosques, parents, organizers, children, teenagers, and youth build a safe and consistent Fajr prayer habit.

## Project Status

- **Current Phase:** Milestone 1 — Phase 1A (Next.js + Bangla-First Foundation)
- **Implemented:**
  - Governance & hygiene baseline (`PROJECT_RULES.md`, `README.md`, `.gitignore`).
  - Next.js App Router with strict TypeScript, Tailwind CSS, ESLint, Prettier, and Vitest.
  - Bangla-first mobile-first shell (`lang="bn"`, `Noto Sans Bengali`, `line-height: 1.7`, skip-to-content link, `44px` minimum touch targets, `SafeNoticeBanner`, reusable `StatusState` for loading/empty/error/success, and global `loading.tsx`/`error.tsx`/`not-found.tsx`).
  - Minimal `GET /api/health` endpoint (`status`, `timestamp` only).
  - GitHub Actions CI workflow (`.github/workflows/ci.yml`) with secret scanning, lint, typecheck, unit/integration tests, and production build checks.
- **Planned (Not Yet Implemented):**
  - **Phase 1B:** Supabase browser/server client separation, `.env.example`, environment validation, and security/rate-limit utilities.
  - **Phase 1C:** PostgreSQL migrations, Row Level Security (RLS) policies, and RLS verification tests.
  - **Product Features (0 of 9 implemented):** Live Glowing Bangladesh Fajr Map, 40-Day Fajr Pledge Wall, FajrKit, Wake-Up Chain, FajrMap, Mosque QR Attendance, Parent Safety Guidance hub, Transparent Sponsor Board, and Organizer Dashboard.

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

No Supabase account or `.env` file is required to run or build Phase 1A.

## Core Principles

All work in this repository is governed by [`PROJECT_RULES.md`](./PROJECT_RULES.md). Non-negotiable highlights:

- **Child Safety First:** Never collect or publish children's photos, phone numbers, home addresses, precise routes, or public child profiles. Children attend the mosque with a guardian.
- **No Shaming or Individual Leaderboards:** Prefer aggregate district/upazila participation and positive encouragement over public individual prayer rankings.
- **Honest Data:** Clearly separate self-reported check-ins from verified mosque attendance; never fabricate counts or verification status.
- **Strictly Apolitical:** No political parties, groups, or slogans.
- **Bangla-First & Mobile-First:** Design primarily for Bangla-speaking mobile users with clean typography and accessible layouts.

## Repository Hygiene & Secret-Protection Practices

1. **Never commit secrets:** Keep `.env`, `.env.local`, API keys, Supabase service-role keys, tokens, and private keys strictly out of Git.
2. **Use `.env.example` for templates only:** When Phase 1B introduces environment variables, document required keys in `.env.example` using empty or fake placeholder values only.
3. **Never expose privileged keys in client code:** Supabase `service_role` keys must never appear in browser bundles, client components, logs, or screenshots.
4. **Preserve Git history:** Never force-push or rewrite shared history on `main`.
5. **Review before commit/deploy:** Summarize changes, risks, and executed checks before committing or deploying.
