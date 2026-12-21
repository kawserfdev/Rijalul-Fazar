# Rijalul Fajr (রিজালুল ফজর) — Permanent Project Rules

These rules govern all engineering, product, safety, data, documentation, and deployment work on the **Rijalul Fajr (রিজালুল ফজর)** repository. Every contributor and AI assistant must read and follow this document before making changes.

---

## 1. Project Identity

- **Project Name:** Rijalul Fajr (রিজালুল ফজর)
- **Purpose:** A digital platform that helps mosques, parents, organizers, children, teenagers, and young people build a safe and consistent Fajr prayer habit.
- **Audience:** Mosque organizers and imams, parents, students, youth, and diaspora sponsors.
- **Language Priority:** Bangla-first, with English support where useful.
- **Product Principles:** Mobile-first, accessible, fast, low-cost, apolitical, privacy-conscious, and community-oriented.

---

## 2. Current Repository State (Inspected 2026-12-03)

- **Implemented Files & Version Control:** Git is initialized on branch `main`. Root governance and hygiene files (`PROJECT_RULES.md`, `README.md`, and `.gitignore`) are in place alongside the Phase 1A Next.js App Router foundation.
- **Implemented Application Code & Tooling (Milestone 1 — Phase 1A):** Next.js App Router with strict TypeScript, Tailwind CSS, Bangla-first typography (`Noto Sans Bengali`, `lang="bn"`, `line-height: 1.7`), mobile-first semantic shell (`AppHeader`, `AppFooter`, `SafeNoticeBanner`, `StatusState`), global `loading.tsx`/`error.tsx`/`not-found.tsx`, minimal `GET /api/health` endpoint, ESLint, Prettier, Vitest unit/integration tests, and GitHub Actions CI (`.github/workflows/ci.yml`).
- **Still Planned (Not Yet Implemented):** Phase 1B (Supabase client split, `.env.example`, environment validation, and security/rate-limit utilities), Phase 1C (SQL migrations, Row Level Security policies, and RLS tests), all 5 proposed database tables, and all 9 core product features listed in Sections 3, 4, and 7. Update this section whenever additional phases or features are implemented and verified.

## 3. Core Product Features (Planned)

1. **Live Glowing Bangladesh Fajr Map:** District and upazila aggregate participation view.
2. **40-Day Fajr Pledge Wall:** Serial numbers and shareable pledge cards.
3. **FajrKit:** Mosque poster, notice, and printable attendance sheet/PDF generator.
4. **Wake-Up Chain:** Invitation links and honest referral tracking.
5. **FajrMap:** Mosque directory and campaign discovery.
6. **Mosque QR Attendance:** Check-in with anti-spam protections and manual fallback.
7. **Parent Safety Guidance:** Clear, practical guidance for families and guardians.
8. **Transparent Sponsor Board:** Mosque-specific, transparent sponsorship records.
9. **Organizer Dashboard:** Campaign calendar, reports, and certificates.

---

## 4. Planned Technology Architecture

The project plan proposes:

- **Web / PWA:** Next.js App Router and Tailwind CSS
- **Backend:** Supabase, PostgreSQL, Realtime, and Row Level Security (RLS)
- **Poster / PDF Generation:** Browser-side HTML5 Canvas and/or jsPDF
- **Hosting / CDN:** Vercel and Cloudflare
- **Future Mobile App:** React Native with Expo or Flutter

**Architecture Rule:** Always inspect the actual repository before assuming any technology above is installed or configured. Once a working architecture is established, do not replace it without explicit approval.

---

## 5. Privacy, Safety, and Ethical Rules

These rules are mandatory and non-negotiable:

- **Child Protection:** Never collect or publish children's photos, phone numbers, home addresses, precise routes, or public child profiles.
- **Guardian Requirement:** Children must attend the mosque with a guardian; product copy and workflows must reinforce this.
- **Healthy Routine:** Encourage early sleep after Isha.
- **No Shaming or Public Individual Rankings:** Do not create public individual prayer leaderboards or shame-based rankings. Prefer aggregate district/upazila progress and positive encouragement.
- **Data Honesty:** Clearly distinguish self-reported check-ins from verified mosque attendance. Never fabricate check-in counts, mosque verification, sponsors, or campaign results.
- **Strictly Apolitical:** Keep the platform completely apolitical. No political parties, political groups, or political slogans.
- **Least Privilege & Secret Hygiene:** Protect personal information and apply least-privilege access. Never expose secrets, API keys, service-role keys, passwords, or tokens in source code, logs, screenshots, or commits.

---

## 6. Engineering Rules

- **Inspect First:** Always inspect the repository structure and existing conventions before making changes.
- **Consistency:** Follow the existing code style, naming conventions, and architecture.
- **Small, Reversible Changes:** Prefer small, focused, reversible changes and avoid unnecessary dependencies.
- **Type Safety:** Use TypeScript types wherever the project uses TypeScript.
- **Validation:** Validate user input on both client and server where appropriate.
- **Database Security:** Use Supabase Row Level Security (RLS) for database access. Never put privileged Supabase service-role credentials in browser code.
- **Complete UI States:** Add loading, empty, error, and success states to user-facing workflows.
- **Button Loading State (standing rule, 2026-12-21):** Every button and navigation link on the site — current and future — must show a visible loading state on click: spinner + "অপেক্ষা করুন…", disabled while pending, and double clicks ignored. Use `PendingButton` for server-action form submits, `ActionButton` for client-side actions/submits, and `PendingLink` for navigation links (all in `src/components/ui/PendingButton.tsx`). Never add a raw `<button>` or `<Link>` without a pending state.
- **Mobile-First & Bangla Typography:** Design mobile-first and verify that Bangla text renders cleanly across screen sizes without broken shaping, clipping, or layout overflow.
- **Client-Side Generation:** Keep poster and PDF generation client-side where feasible to minimize cost and server load.
- **Performance Honesty:** Use caching and rate limiting where appropriate, but never promise traffic capacity without load testing.

---

## 7. Database Principles

The project plan proposes the following core tables (currently **planned**, not yet created):

- `mosques`
- `daily_checkins`
- `pledges`
- `invite_chains`
- `district_daily_stats`

**Database Rules:**

- Treat these entities as proposed until verified in the live schema.
- Inspect the current database schema before proposing migrations.
- Use safe, reviewable migrations.
- Never reset, drop, or overwrite production data without explicit approval.

---

## 8. Testing and Quality Standards

Before declaring any development task complete:

- Run the relevant lint, type-check, and build commands available in the repository.
- Add or update tests for meaningful behavior.
- Check responsive layouts and Bangla typography.
- Verify privacy safeguards, authorization/RLS, input validation, and abuse prevention.
- Report warnings and failures honestly; never claim tests or checks passed unless they actually ran and succeeded.

---

## 9. Git and Deployment Safety

- Never force-push.
- Never rewrite Git history without explicit approval.
- Never commit `.env` files or secrets.
- Do not deploy to production, modify production database data, or change DNS without explicit approval.
- Before any commit or deployment, summarize the changes and risks and request explicit approval.
- Preserve existing user changes; never overwrite unrelated work.

---

## 10. Required Workflow for Every Development Task

1. Understand the requested outcome.
2. Inspect relevant files and existing implementation.
3. Identify risks, assumptions, and affected components.
4. Propose a concise plan for significant changes.
5. Implement only the requested scope.
6. Run appropriate checks and tests.
7. Summarize files changed, checks performed, remaining issues, and next steps.

---

## 11. Documentation Behavior

- Keep project documentation updated whenever architecture, schema, or workflows change.
- Clearly distinguish **implemented** features from **planned** features.
- Clearly distinguish **measured metrics** from goals and estimates.
- Never invent facts about the project.
