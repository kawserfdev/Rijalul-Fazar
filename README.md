# Rijalul Fajr (রিজালুল ফজর)

**রিজালুল ফজর** একটি কমিউনিটি-ভিত্তিক ডিজিটাল প্ল্যাটফর্ম, যা মসজিদ, অভিভাবক, আয়োজক, শিশু-কিশোর এবং তরুণদের নিরাপদ ও নিয়মিত ফজরের নামাজের অভ্যাস গড়ে তুলতে সহায়তা করে।

**Rijalul Fajr** is a Bangla-first, mobile-first, apolitical, and privacy-conscious community platform helping mosques, parents, organizers, children, teenagers, and youth build a safe and consistent Fajr prayer habit.

## Project Status

- **Current Phase:** Milestone 0 (Repository Hygiene & Documentation Baseline)
- **Implemented:** Project governance rules (`PROJECT_RULES.md`), repository overview (`README.md`), and secret/artifact ignore rules (`.gitignore`).
- **Planned (Not Yet Implemented):** Web/PWA application (Next.js App Router, Tailwind CSS, TypeScript), backend and Row Level Security (Supabase/PostgreSQL), client-side poster/PDF generation (HTML5 Canvas / jsPDF), automated test suite, and all 9 core product features.

## Core Principles

All work in this repository is governed by [`PROJECT_RULES.md`](./PROJECT_RULES.md). Non-negotiable highlights:

- **Child Safety First:** Never collect or publish children's photos, phone numbers, home addresses, precise routes, or public child profiles. Children attend the mosque with a guardian.
- **No Shaming or Individual Leaderboards:** Prefer aggregate district/upazila participation and positive encouragement over public individual prayer rankings.
- **Honest Data:** Clearly separate self-reported check-ins from verified mosque attendance; never fabricate counts or verification status.
- **Strictly Apolitical:** No political parties, groups, or slogans.
- **Bangla-First & Mobile-First:** Design primarily for Bangla-speaking mobile users with clean typography and accessible layouts.

## Repository Hygiene & Secret-Protection Practices

1. **Never commit secrets:** Keep `.env`, `.env.local`, API keys, Supabase service-role keys, tokens, and private keys strictly out of Git.
2. **Use `.env.example` for templates only:** Once Milestone 1 introduces environment variables, document required keys in `.env.example` using empty or fake placeholder values only.
3. **Never expose privileged keys in client code:** Supabase `service_role` keys must never appear in browser bundles, client components, logs, or screenshots.
4. **Preserve Git history:** Never force-push or rewrite shared history on `main`.
5. **Review before commit/deploy:** Summarize changes, risks, and executed checks before committing or deploying.

## Minimum Checks Before Application Scaffolding (Milestone 1 Gate)

Before scaffolding Next.js or Supabase in Milestone 1, verify all of the following:

- [ ] Root `.gitignore` is committed and verified to ignore `.env`, `.env.local`, `node_modules/`, `.next/`, and `.vercel/`.
- [ ] `PROJECT_RULES.md` Section 2 accurately reflects the live repository state.
- [ ] `README.md` uses the official name `Rijalul Fajr (রিজালুল ফজর)` and separates implemented vs. planned scope.
- [ ] Working tree contains zero real credentials, tokens, or untracked secret files.
- [ ] GitHub repository settings on `main` have force-push disabled and secret scanning enabled (verified by repository owner).
