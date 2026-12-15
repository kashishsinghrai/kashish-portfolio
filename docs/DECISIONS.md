# Engineering Decision Log

## M0 — Audit
- **Secrets scanning without `gitleaks`:** Ran a custom Python scanner across all 46 commits and 337 unique git text blobs. Identified hardcoded admin credentials in historical commit `9d022d3` (`src/app/api/setup-admin/route.ts`, deleted in `0ce1318`); logged rotation requirement without rewriting git history.
- **Public resume replacement:** Replaced the original `public/Kashish_Singh_Resume.pdf` (which contained a phone number, old email, and `Founder & CEO` wording) with a clean fallback PDF derived strictly from Section 3 facts.

## M1 — Foundation & Safety
- **Branching strategy:** Stacked milestone branches (`main -> feat/m1-foundation -> feat/m2-data -> ...`) so `main` stays untouched until final approval.
- **Tailwind CSS v4 tokens:** Mapped dark (`#070B14`) and light (`#F7F9FC`) palettes directly via `@theme inline` and CSS custom properties in `src/app/globals.css`, pairing `#070B14` text on dark primary `#4C8DFF` buttons and `#FFFFFF` on light `#185ABE` buttons for WCAG AA contrast.
- **Session & CSRF boundary:** Removed `"use server"` from `src/lib/session.ts` so `getVerifiedSession()` cannot be invoked by clients; moved `checkAuthAction` and `logoutAction` to `src/lib/actions/auth.ts`; stripped `access_token` from `/api/auth` JSON response; enforced `AUTH_SECRET` >= 32 chars in `src/lib/env.ts`; added `src/proxy.ts`.
- **Dependency security:** Upgraded `next` to `16.5.1`, `argon2` to `0.45.3`, pinned `prisma@6.12.0`, and achieved 0 vulnerabilities in `npm audit`.

## M2 — Data Model, Seed & Snapshot Fallback
- **Non-destructive additive SQL:** Authored `prisma/migrations/0001_cms_rebuild/migration.sql` using `CREATE TABLE IF NOT EXISTS` and `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` plus `prisma/backup.ts` so existing database tables and rows are preserved without `DROP` or `--force-reset`.
- **Achievements visibility default:** Seeded the two Section 3 achievements as `DRAFT` pending owner review/publish in Admin.
- **Next.js 16 Cache Components + Snapshot Fallback:** Enabled `cacheComponents: true` in `next.config.ts`, replaced `force-dynamic` across public pages with `'use cache'`, `cacheLife('hours')`, `cacheTag`, and `updateTag` / `revalidateTag(..., 'max')`, and wired `content/snapshot.json` fallback in `src/lib/content.ts`.
- **Legacy `/notes` retirement:** Added permanent redirects from `/notes` and `/notes/:path*` to `/blog` in `next.config.ts`.

## M3 — Public Site & SEO
- **Server-side syntax highlighting & lightweight Mermaid rendering:** Rendered code blocks via `shiki` `codeToTokens` in Server Components (no client highlighter bundle) and parsed `flowchart` Mermaid edges into accessible CSS/flexbox cards so zero heavy diagram libraries ship to public routes.
- **Contact rate limiting & spam defense:** Added honeypot validation, Zod schemas shared between client (`react-hook-form`) and `/api/contact`, salted IP hashing, and PostgreSQL `RateLimit` storage (5/hour/IP) with automatic in-memory fallback when offline.
- **Resume streaming endpoint:** Added `/api/resume` to serve either Admin-configured PDF URLs or the local fallback PDF with `Content-Disposition` filename `Kashish_Singh_Resume.pdf`.


## M4 — Admin Core & CRUD Modules
- **Route isolation & session architecture:** Placed authenticated CMS routes under `src/app/admin/(protected)/` with `<Suspense>` session gating while keeping `/admin/login` standalone, plus `src/proxy.ts` enforcing `X-Robots-Tag: noindex, nofollow` and early redirect for unauthenticated requests.
- **Database-backed revocation & CSRF:** Bound cookie sessions to hashed server `Session` rows with 1-hour sliding rotation, optional AES-256-GCM encrypted TOTP 2FA (`otpauth` + `qrcode`), rate-limited login attempts with 5-failure account lockouts, and HMAC-signed `ks_csrf` tokens validated on Server Actions.
- **Soft-delete recovery & audit logging:** Added 30-day soft-delete restore (`TrashSection`) and `AuditLog` persistence across Projects (full case-study + screenshots editor), Skills & Categories, Experience & Training, and draft-first Achievements.

## M5 — Admin Posts, Messages, Media, Settings & Data Tools
- **Posts & dynamic tags:** Added blog CRUD with automatic word-count reading time, `Tag` upserts, SEO fields, draft/published workflow, drag-reorder, and `/blog` + `/sitemap.xml` tag revalidation.
- **Inbox & formula-safe CSV export:** Built `/admin/messages` with Unread/Inbox/Archived filters, read/archive state actions, `mailto:` replies, 30-day soft delete, and RFC 4180 CSV export (`escapeCsvCell` prefix-neutralizing `=`, `+`, `-`, `@`).
- **Free-tier Media storage adapter:** Added authenticated `/api/admin/media` multipart uploads with MIME + magic-byte signature validation (JPEG/PNG/WebP/AVIF/PDF, 5 MB limit), required alt text, usage tracking against Settings/Projects/Posts before deletion, and `local` / `supabase` / `cloudinary` adapters.
- **Settings & Data Tools:** Added singleton Settings editor (hero copy, availability chip, About bio, Resume PDF URL/filename, SEO, default theme, nav toggles) and Data Tools (JSON backup export/import, ground-truth re-seed preserving credentials, and local `snapshot.json` sync).

## M6 — Testing, Accessibility, Performance & CI
- **Automated policy & UI test suite:** Expanded Vitest coverage (`26` unit/component tests across `11` files) including Testing Library checks on `ProjectCard` and `ContactForm`, CSV formula-escaping tests, media magic-byte checks, and an automated scanner ensuring zero disallowed marketing superlatives or legacy email across `src/` and `content/snapshot.json`.
- **Playwright critical flows & CI workflow:** Added `playwright.config.ts`, `tests/e2e/portfolio.spec.ts` covering the 5 critical flows (`playwright.config.ts` runs against `PLAYWRIGHT_WITH_DB=1` PostgreSQL service in `.github/workflows/ci.yml`), and `.github/workflows/ci.yml` with `gitleaks`, `lint`, `typecheck`, `test`, `build`, and `e2e` jobs.
- **Mobile Lighthouse optimization:** Rendered `Hero` as an above-the-fold Server Component without `opacity: 0` animation delay, restricted `FadeIn` motion to below-the-fold scroll reveals respecting `useReducedMotion()`, code-split `ContactForm` on `/`, fixed sequential `<h1> -> <h2>` heading order on `/projects`, added `generateStaticParams()` to `/projects/[slug]`, and set `partialPrefetching: false` to eliminate cross-route JS prefetch stalls during initial hydration.

## M7 — Documentation & Repository Setup
- **README & Screenshots:** Rewrote `README.md` with plain, accurate copy, an architecture Mermaid flowchart, verified dark/light/detail/admin screenshots in `docs/screenshots/`, complete `.env.example` environment reference, npm script table, and MIT license link.
- **GitHub metadata steps:** Verified `gh` CLI is not installed locally; added exact `gh repo edit` and GitHub Web UI steps in `README.md` and the final owner checklist to set the repository description, homepage URL, and topics (`nextjs`, `typescript`, `prisma`, `postgresql`, `portfolio`, `cms`, `tailwindcss`).

## M8 — Deployment Checklist & Verification
- **Deploy runbook & smoke test:** Added `docs/DEPLOY_CHECKLIST.md` (Vercel environment variable checklist by name only, non-destructive backup/migration/seed commands, preview/production verification, and instant rollback steps) plus executable `scripts/smoke-check.mjs` verified locally against `next start`.
- **Release safety:** Kept `main` untouched across M1–M8 (`feat/m1-foundation` through `feat/m8-deploy`) awaiting owner review and merge approval.

## M9 (Task Group 1) — Bug Fixes & Hardening (`feat/m9-fixes-design`)
- **Runtime vs. seed environment split (B1) & LAN dev origins (B6):** Removed `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `getEnv()` runtime validation in `src/lib/env.ts` so unrelated public routes never 500 if seed credentials are changed or unconfigured at runtime; moved seed validation (`>= 14` character `ADMIN_PASSWORD`) to `src/lib/seed-env.ts` and `prisma/seed.ts`. Added `DEV_ALLOWED_ORIGINS` parsing via `src/lib/dev-origins.ts` scoped strictly to `NODE_ENV === "development"` for `next.config.ts` `allowedDevOrigins`.
- **Home ContactForm instant validation & smooth-scroll config (B2):** Replaced `next/dynamic(..., { ssr: false })` on `ContactForm` inside `/` with a regular Client Component boundary import in `src/app/page.tsx` while keeping heavy form validation deps lazy-loaded on submit inside `ContactForm.tsx`, and added `data-scroll-behavior="smooth"` to `<html>`.
- **Deterministic theme toggle (B3) & CSS-first visibility (B4):** Changed `ThemeToggle` to deterministically toggle `resolvedTheme` between `dark` and `light` instead of cycling through `system` (which matched OS dark mode and appeared unresponsive). Replaced Framer Motion `whileInView` `opacity: 0` initial hides in `FadeIn` with CSS-first visible `.reveal-visible` (`opacity: 1` by default, progressive settle animation via `IntersectionObserver`).
- **Placeholder `TODO` filtering (B5) & non-UUID record ID support:** Demoted unfinished placeholder projects (`GradLink`, `Service Connect`, `CareerPath AI`) to `DRAFT` in `seed-data.ts` and `content/snapshot.json`, filtered out any item with `\bTODO\b` from public queries in `src/lib/public-filters.ts` + `src/lib/content.ts`, and replaced strict `.uuid()` checks across all CMS Server Actions with `recordIdSchema` so seeded IDs like `seed-exp-*` / `seed-ach-*` work in the admin editor.
- **Admin CLI password reset (B7) & resume empty state (B8):** Added `npm run admin:reset-password` (`scripts/reset-admin-password.ts` + `src/lib/reset-password.ts`) reading only `DATABASE_URL`, enforcing `>= 14` characters without CLI arguments via hidden prompt, hashing with Argon2id (`src/lib/password.ts`), revoking active sessions, and logging `CLI_RESET_PASSWORD`. Removed `public/Kashish_Singh_Resume.pdf`, returned HTTP 404 from `/api/resume` when no PDF is uploaded, and rendered a `"Resume coming soon"` state on `/resume` (with Hero linking to `/resume` until an uploaded PDF is configured).

## M9 (Task Group 2) — Design Upgrade (`feat/m9-fixes-design`)
- **Rotating Hero Role (`RotatingRole.tsx`):** Added an interactive cycling role line (`Backend-focused developer`, `Full-stack developer`, `Flutter developer`) paired with static screen-reader copy (`sr-only`) and automatic animation bypass when `prefers-reduced-motion: reduce` matches.
- **No-Flash 6-Preset Accent Picker (`accent-presets.ts`, `AccentPicker.tsx`, `layout.tsx`):** Added 6 WCAG AA-verified color presets (defaulting to Blue & Teal) written to `localStorage` and hydrated synchronously via an inline `<head>` script before paint to prevent theme/accent flicker.
- **Skills Icon Grid & Project Card Previews (`SkillsGrid.tsx`, `SkillIcon.tsx`, `ProjectCard.tsx`):** Reworked Skills into grouped category cards containing two-column icon tiles with hover, focus, and tap-revealed proficiency levels; added hover lift and browser-frame preview styling (falling back cleanly to metadata preview when `coverImage` is unset) to `ProjectCard`.
- **Achievements & Proof, Scrollspy Nav, Footer Wordmark & 404 (`AchievementsSection.tsx`, `ScrollSpyNav.tsx`, `Footer.tsx`, `not-found.tsx`):** Added dedicated `Achievements & Proof` cards for owner-published achievements with verification links, a smooth-scrolling section scrollspy bar on `/` (`scroll-mt-28` section offsets), a compact `KS` footer wordmark lockup, and a helpful 404 recovery page.
