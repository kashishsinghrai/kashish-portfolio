# Repository Audit & Rebuild Plan (`kashish-portfolio`)

Audit date: 2026-12-14  
Baseline commit: `8653bda` on branch `main` (46 commits total; remote `origin`: `https://github.com/kashishsinghrai/kashish-portfolio.git`)

---

## 1. Executive Summary

The repository is a Next.js 16 App Router + TypeScript + Tailwind CSS v4 + Prisma/PostgreSQL portfolio and admin CMS. While basic CRUD Server Actions and custom Argon2 + HMAC-SHA256 cookie auth exist, the project currently has several critical security gaps, non-trivial brand/copy mismatches, missing recruiter-facing sections, no tests or CI, and `force-dynamic` on every database-backed page.

In this fresh clone, `node_modules/` and `.env` are not present locally, and neither `gitleaks` nor `gh` CLI is installed on `PATH`. All observations below are derived from inspecting every source file, configuration file, asset in `public/`, `package-lock.json`, and all 46 commits (337 unique text blobs) in `.git`.

---

## 2. Current Repository Structure

### Root Configuration & Metadata
- `AGENTS.md`, `CLAUDE.md` — Instructs reading bundled Next.js 16 docs (`node_modules/next/dist/docs/`) before coding and following deprecation notices.
- `package.json`, `package-lock.json` — Next.js `16.2.3`, React `19.2.4`, TypeScript `5.9.3`, Prisma `6.19.3`, Tailwind CSS `4.3.3` (`@tailwindcss/postcss`), `argon2` `0.45.1`, `framer-motion` `12.42.2`, `lucide-react` `1.25.0`, `react-icons` `5.7.0`, `react-markdown` `10.1.0`, plus unused packages (`@navojit/auth`, `drizzle-orm`, `postgres`, `clear`, `@supabase/supabase-js`, `@types/d3-*`).
- `next.config.ts` — Sets `serverExternalPackages: ["argon2", "postgres"]` and permissive `images.remotePatterns` (`https://**`). No security headers configured.
- `tailwind.config.ts` — Tailwind v3-style config defining `primary: "#d16b1a"`, `neonBlue: "#00f0ff"`, `amethyst: "#9b51e0"`, `--font-clash`, and glass shadows.
- `postcss.config.js`, `tsconfig.json` (`strict: true`), `eslint.config.mjs`, `.gitignore`.
- `README.md` — Contains outdated copy, emoji, wrong env var name (`NAVOJIT_AUTH_SECRET`), and claims MIT license despite no `LICENSE` file in the repo.
- `scripts/patch-navojit.js` — Legacy runtime patch script for `@navojit/auth` (contains dummy Resend fallback string; unused after commit `91a7583`).

### Database (`prisma/schema.prisma`)
- Currently defines 6 models: `AdminUser`, `Project`, `BlogPost`, `OpenSourcePackage`, `Profile`, `Note`.
- Dual `PrismaClient` singletons exist: `src/db.ts` (logs all queries, imported by `src/app/api/auth/route.ts`) and `src/lib/db.ts` (imported by actions and pages).

### Application Routes (`src/app/`)
- Public routes:
  - `src/app/page.tsx` (`force-dynamic`) — Renders `Hero`, empty `Blog` ("No posts yet"), empty `Notes` ("No notes yet"), hardcoded `DeepDives`, and `Footer`.
  - `src/app/about/page.tsx` (`force-dynamic`) — Renders bio, contact/links (hardcoded old email), hardcoded `current` / `software` / `hardware` arrays, and `AvatarImage`.
  - `src/app/projects/page.tsx` (`force-dynamic`) — Renders project cards in a bento grid with direct external links (no `/projects/[slug]` case study route).
  - `src/app/blog/page.tsx`, `src/app/blog/[slug]/page.tsx` (`force-dynamic`) — Lists and renders `BlogPost` Markdown without `rehype-sanitize`.
  - `src/app/notes/page.tsx`, `src/app/notes/[id]/page.tsx` (`force-dynamic`) — Lists and renders `Note` Markdown without `rehype-sanitize`.
  - `src/app/robots.ts` — Allows `/` everywhere (does not disallow `/admin` or `/api`).
  - `src/app/sitemap.ts` — Static array with only `/`, `/about`, `/projects`.
- Admin & API routes:
  - `src/app/admin/layout.tsx`, `src/app/admin/page.tsx` — Client-side auth gate + tabbed dashboard (`overview`, `about`, `projects`, `posts`, `notes`).
  - `src/app/admin/AboutManager.tsx`, `ProjectsManager.tsx`, `PostsManager.tsx`, `NotesManager.tsx`.
  - `src/app/admin/AuthProvider.tsx` — Deprecated empty stub.
  - `src/app/api/auth/route.ts` — Login POST handler verifying Argon2 hash and issuing HS256 JWT in `navojit_access_token` cookie AND returning `access_token` in JSON body.
  - `src/app/api/auth/[...catchall]/route.ts` — Legacy stub returning 404 JSON.

### Server Actions & Libraries (`src/lib/`, `src/app/actions/`)
- `src/lib/auth.ts` — Custom HMAC-SHA256 JWT signing/verification + Argon2 password hashing.
- `src/lib/session.ts` — Marked `"use server"`; exports `getSessionToken`, `isAuthenticated`, `logout`.
- `src/lib/actions/projects.ts`, `posts.ts`, `notes.ts`, `profile.ts` — Authenticated via `isAuthenticated()`, using `revalidatePath()` without `zod` validation.
- `src/app/actions/portfolio.ts` — Duplicate Server Actions (`getProjects`, `createProject`, `getBlogPosts`, `getOpenSourcePackages`) where `createProject` has **no auth check**.
- `src/lib/utils.ts` — `cn()` helper.
- `src/data/user.ts` — Deprecated placeholder comment.

### Components (`src/components/`) & Public Assets (`public/`)
- Active components: `Navbar/Navbar.tsx`, `Hero/Hero.tsx`, `BlogList/BlogList.tsx`, `DeepDives/DeepDives.tsx`, `Footer/Footer.tsx`, `AvatarImage.tsx`, `CustomCursor.tsx`.
- Unused legacy components still in repo: `InnovationLab/BentoGrid.tsx`, `Timeline/DualTimeline.tsx`, `ProjectCard/ProjectCard.tsx`, `Sidebar/Sidebar.tsx`.
- `public/`: `.png` (921,612 bytes, nameless file), `me.jpg` (2,012,930 bytes), `hero-avatar.png` (215,680 bytes), `og-image.jpg` (215,680 bytes — identical byte size to `hero-avatar.png`), `Kashish_Singh_Resume.pdf` (187,829 bytes), `manifest.json`, `favicon.ico`, and unused Next starter SVGs (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`).

---

## 3. Secrets & Sensitive Data Scan Results

Method: Scanned all 46 commits, all file paths ever tracked, and all 337 unique text blobs in `.git` plus the `HEAD` working tree using a Python scanner (`gitleaks` is not installed on this machine; recommend running `gitleaks detect` in CI/local once installed as an additional verification).

### Findings
1. **CRITICAL — Hardcoded Admin Credentials in Git History (`src/app/api/setup-admin/route.ts`)**
   - Introduced in commit `9d022d3` (`2026-07-26`), deleted in commit `0ce1318` (`2026-07-26`).
   - Contained an unauthenticated `GET` handler that upserted an `AdminUser` (`founder@navojit.com`) with a hardcoded plaintext password in source control.
   - **Required owner action:** Rotate/replace the admin credentials in the production database immediately (and remove any `founder@navojit.com` account if it still exists). Do not rewrite git history unless explicitly approved.
2. **HIGH — Hardcoded Fallback Signing Secret (`src/lib/auth.ts:9`)**
   - `process.env.NAVOJIT_SECRET || "fallback-dev-secret-change-in-prod"` allows token forgery whenever `NAVOJIT_SECRET` is missing.
3. **HIGH — Sensitive Personal Data in `public/Kashish_Singh_Resume.pdf`**
   - The committed PDF contains a personal mobile number (`+91-7267011705`), the old email (`kashishsingh124356@gmail.com`), and banned/unverified titles (`Founder & CEO`, `Oraysen`, `YHills Edutech`, `School Management Website`). Violates Hard Rule 9 and Ground Truth rules.
4. **LOW / Informational — No `.env` or Live Provider Keys in Git History**
   - No `.env*`, `.pem`, or `.key` files were ever committed (`temp-auth` was gitignored in `0589ad5` and never tracked in history).
   - `README.md:46-48` contains placeholder local PostgreSQL URLs and `"your-secure-secret"`.
   - `scripts/patch-navojit.js` contains the placeholder `"re_123456789_dummy_key"`.
   - Historical commits `cfa1e69` and `ca4ddb5` briefly added Google Search Console verification and AdSense IDs to `src/app/layout.tsx`, both already removed in `b360c97`.

---

## 4. Issues Identified (Categorized)

### Security & Auth
- **Unauthenticated mutation:** `src/app/actions/portfolio.ts:20` (`createProject`) has `"use server"` with zero auth check.
- **Session token exposure risk:** `src/lib/session.ts` exposes `getSessionToken()` as a `"use server"` Server Action, which allows a client call to retrieve the `HttpOnly` cookie value.
- **Login API leaks token in body:** `src/app/api/auth/route.ts:39` returns `access_token` in JSON alongside setting the cookie.
- **Weak JWT validation:** `src/lib/auth.ts` uses `!==` instead of `crypto.timingSafeEqual`, ignores JWT header `alg`/`typ`, and lacks server-side `Session` tracking (cannot revoke sessions or sign out everywhere).
- **Missing protections:** No login rate limiting/lockout, no CSRF protection, no Zod validation on actions/routes, no `AuditLog`, no optional TOTP 2FA, no `proxy.ts`, no security headers (`CSP`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
- **Unsanitized Markdown:** `src/app/blog/[slug]/page.tsx` and `src/app/notes/[id]/page.tsx` render raw Markdown without `rehype-sanitize`.
- **No `npm audit` verification yet:** `node_modules` is absent; dependency versions in `package.json` use `^` ranges instead of pinned versions.

### Ground Truth, Copy & Content
- **Old email (`kashishsingh124356@gmail.com`)** appears in:
  - `src/components/Navbar/Navbar.tsx` (lines 109, 165)
  - `src/components/Sidebar/Sidebar.tsx` (line 101)
  - `src/app/about/page.tsx` (lines 55, 56)
  - `public/Kashish_Singh_Resume.pdf`
- **Banned / overclaiming wording** appears in:
  - `src/app/layout.tsx` (`"Software Architect"`, `"Founder of Navojit"`, `"Software Engineer & Founder"`, `"enterprise-grade digital ecosystems"`)
  - `src/components/Hero/Hero.tsx` (`"Architecting Navojit. Engineering Digital Ecosystems."`)
  - `src/app/projects/page.tsx` (`"Digital Ecosystems."`, `"Architecting scalable backends..."`)
  - `src/app/about/page.tsx` (`"architect, and the founder of Navojit Technologies"`, `"digital ecosystems"`, `"enterprise-grade software"`, `"Software Ecosystem"`, `"Mentor, and Tech Innovator"`)
  - `README.md` (`"Founder & CEO"`, `"enterprise-grade"`, `"zero backdoor vulnerabilities"`, marketing emojis)
  - `src/components/InnovationLab/BentoGrid.tsx` (`"Navojit Ecosystem"`, `"Oraysen & Udyti"`, `"zero-trust security architecture"`)
  - `src/components/Timeline/DualTimeline.tsx` (`"BSc Mathematics & ADCA"`, `"Mentored 500+ students"`, `"Founded Navojit Technologies"`, `"enterprise-grade digital ecosystems"`)
  - `src/app/admin/page.tsx`, `AboutManager.tsx`, `prisma/schema.prisma` (`"ecosystem"`, `"FOUNDER"`).
- **Empty / misleading UI:**
  - `src/app/page.tsx` renders `"No posts yet"` and `"No notes yet"` sections and a fake `"Email signup"` block in `Footer.tsx` promising weekly updates with no form or backend.
  - `Navbar.tsx` always links `/blog` and `/notes` even when zero posts exist.
  - Home page lacks Projects, Skills, Experience/Training, Navojit card, and Contact CTA.
- **Missing `LICENSE` file:** `README.md` claims MIT license, but no `LICENSE` file exists.

### Architecture, Performance & Design System
- **Every public DB page uses `export const dynamic = "force-dynamic"`**, causing live database dependency on every request (poor resilience against Supabase free-tier pauses/cold starts, slower LCP/TTFB). No static snapshot fallback (`content/snapshot.json`) exists.
- **Next.js 16 caching & boundary conventions unused:** Not using `use cache`, `cacheLife`, `cacheTag`, `revalidateTag(tag, profile)`, `updateTag(tag)`, or `proxy.ts`.
- **Tailwind CSS v4 mismatch:** `globals.css` uses `@import "tailwindcss";` while `tailwind.config.ts` uses v3 config keys and classes like `text-accent-blue`, `text-accent-orange`, `text-foreground`, `bg-background` are undefined or mismatched in CSS variables.
- **Missing Design System requirements:** No light mode (`next-themes`), missing `Space Grotesk` and `JetBrains Mono` fonts, `CustomCursor.tsx` harms accessibility/performance, heavy `backdrop-blur-xl` across cards, no `prefers-reduced-motion` guards, no skip link.
- **Admin UX & Bundle issues:**
  - Single client-heavy `/admin` component instead of `/admin/login` + server-protected `/admin` route group (`Admin` code must not leak to public routes).
  - Row action buttons (`Edit`/`Delete`) use `opacity-0 group-hover:opacity-100`, making them hidden on mobile touchscreens.
  - `PostsManager.tsx` calls `getPosts()` (defaults `includeUnpublished = false`), hiding drafts after saving!
  - Missing CRUD modules: Skills, Experience/Training, Achievements, Messages Inbox, Media Library, Site Settings, Audit Log, Backup/Import, Drag-and-drop reorder, Soft delete/30-day undo, Markdown preview.
- **Public asset bloat & configuration issues:**
  - `public/.png` (921 KB nameless file), `public/me.jpg` (2.01 MB), duplicate `og-image.jpg` / `hero-avatar.png`, unused starter SVGs.
  - `sitemap.ts` missing `/projects/[slug]`, `/contact`, `/resume`, `/blog/[slug]`; `robots.ts` missing `disallow: ["/admin", "/api"]`.
  - `next.config.ts` allows any `https://**` remote image domain and lacks security headers.

---

## 5. Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Compromised `founder@navojit.com` account from commit `9d022d3` | Unauthorized admin access if deployed DB still holds that password | Owner rotates/replaces admin user via new seed script; revoke all sessions |
| Live DB schema/data loss during refactor | Losing existing rows in Supabase Postgres | Export JSON/SQL backup first; use non-destructive migrations only (`prisma migrate deploy` / additive SQL) |
| Supabase Postgres free-tier pause or cold start | Public pages error or time out | Cache public reads with Next.js 16 `use cache` + `cacheLife` + `cacheTag`, revalidate on admin save, and fall back to `content/snapshot.json` |
| Phone number & old email in `public/Kashish_Singh_Resume.pdf` | Privacy exposure (Rule 9) & outdated recruiter contact | Remove/replace committed PDF in M1; manage future uploads privately via Admin |
| Tailwind v4 CSS/token mismatch during refactor | Broken theme styles across dark/light modes | Define CSS custom properties cleanly in `globals.css` with `@theme` mapping before refactoring UI components |
| Unpinned dependencies / transitive vulnerabilities | Unexpected breaks or `npm audit` failures | Pin versions cleanly, remove unused packages (`@navojit/auth`, `drizzle-orm`, `postgres`, `clear`, `@types/d3-*`), run `npm audit` |

---

## 6. Milestone Execution Plan

- **M1 — Foundation & Safety (`feat/m1-foundation`)**
  - Create `MIT` `LICENSE` file; remove `scripts/patch-navojit.js` and unused packages (`@navojit/auth`, `drizzle-orm`, `postgres`, `clear`, `@types/d3-*`, `react-icons`); pin dependency versions; install `zod`, `next-themes`, `lucide-react` (already present), `shadcn/ui` primitives, `vitest`.
  - Add `src/lib/env.ts` (Zod env validation failing fast when required secrets are missing) and complete `.env.example`.
  - Remove `CustomCursor.tsx`, remove `src/app/actions/portfolio.ts` (or secure/consolidate), fix `src/lib/session.ts` so `getSessionToken` is never exposed as a Server Action, remove fallback JWT secret, fix `src/app/api/auth/route.ts` not to leak token in JSON, remove unused legacy components (`BentoGrid.tsx`, `DualTimeline.tsx`, `Sidebar.tsx`, `ProjectCard.tsx`).
  - Replace `kashishsingh124356@gmail.com` with `kashishsingh.tech@gmail.com` everywhere; remove banned copy and fake email signup; handle `public/.png`, oversized `me.jpg`, and sanitized/placeholder resume handling per owner confirmation.
  - Set up design tokens (dark + light CSS variables), `next-themes`, `next/font` (`Inter`, `Space Grotesk`, `JetBrains Mono`), `next.config.ts` security headers, `proxy.ts`, and base UI components.

- **M2 — Data Model, Seed & Snapshot Fallback (`feat/m2-data`)**
  - Export backup of current DB (if reachable) before schema changes.
  - Update `prisma/schema.prisma` with non-destructive migrations to target models: `AdminUser`, `Session`, `Project`, `ProjectImage`, `SkillCategory`, `Skill`, `Experience`, `Achievement`, `Post`, `Tag`, `Message`, `Media`, `Setting`, `AuditLog`, `RateLimit` with `status`, `sortOrder`, `deletedAt`, and indexes on `slug`, `status`, `sortOrder`.
  - Consolidate to a single Prisma client (`src/lib/db.ts`), build `prisma/seed.ts` strictly using Section 3 ground truth (marking unconfirmed/missing descriptions as `TODO: owner to fill`), create `content/snapshot.json` and resilient `src/lib/content.ts` data layer using Next.js 16 `'use cache'`, `cacheLife`, `cacheTag`, and snapshot fallback.

- **M3 — Public Site & SEO (`feat/m3-public`)**
  - Implement all public routes: `/`, `/projects`, `/projects/[slug]`, `/about`, `/contact`, `/resume`, `/blog`, `/blog/[slug]` (nav links hidden until published posts exist), plus `not-found.tsx` and `error.tsx`.
  - Home sections in order: Hero (`Open to internships | Ahmedabad, India` toggleable), 3 Featured Projects, Grouped Skills (`Core`, `Comfortable`, `Learning`), Experience & Training timeline + confirmed Achievements, Navojit factual card (`/about#navojit`), Latest Writing (conditional), Contact CTA + form.
  - Add `/api/contact` (Zod, honeypot, DB `RateLimit` 5/hr/IP, DB `Message` storage, optional Resend email notification).
  - Add `next/og` share images, per-page metadata & canonicals, JSON-LD `Person`, dynamic `sitemap.ts`, updated `robots.ts`, Vercel Web Analytics, subtle `prefers-reduced-motion`-aware motion, and responsive audit (360px / 1440px, dark / light).

- **M4 — Admin Core (`feat/m4-admin-core`)**
  - Route group isolation so admin JS never ships to public pages.
  - Dedicated `/admin/login` and `/admin` routes with `proxy.ts` + server-side session verification in every page, Server Action, and route handler.
  - Server-backed `Session` table (expiry, rotation, "sign out everywhere"), login rate limiting + temporary lockout, CSRF validation, optional TOTP 2FA, change-password page, and `AuditLog` tracking.
  - Mobile-friendly CMS layout + Dashboard + full CRUD (create, edit, draft/publish, drag-and-drop reorder via `@dnd-kit`, confirm modal, soft delete with 30-day undo, TanStack Table / mobile card view) for Projects (including case-study fields & screenshots), Skills, Experience & Training, and Achievements.

- **M5 — Admin Remainder & Revalidation Wiring (`feat/m5-admin-rest`)**
  - Posts module (Markdown editor with live preview, `remark-gfm`, `rehype-sanitize`, `shiki` / `rehype-pretty-code`, tags, SEO fields, reading time).
  - Messages Inbox (read/unread, archive, delete, reply via `mailto:`, CSV export).
  - Media Library (free-tier storage upload with size/type validation, required alt text, usage check before delete) + Resume PDF upload (`Kashish_Singh_Resume.pdf`).
  - Site Settings singleton editor + Data Tools (JSON backup export, JSON import, re-seed trigger).
  - Wire every save/delete/reorder to Next.js 16 `revalidateTag` / `updateTag` (and snapshot sync where appropriate) so public updates appear within seconds.

- **M6 — Quality, Testing & CI (`feat/m6-quality`)**
  - Unit tests (`vitest` + Testing Library) for auth/session, Zod schemas, rate limiting, Markdown sanitization, snapshot fallback.
  - Playwright E2E tests for all 5 critical flows (public pages render, contact form, admin login, create project, deleted project disappears from public site).
  - Lighthouse mobile audit (>=95 across Performance, Accessibility, Best Practices, SEO; LCP < 2.5s; CLS < 0.1), accessibility audit, `npm audit`, and GitHub Actions CI workflow (lint, typecheck, test, build, gitleaks).

- **M7 — Documentation & GitHub (`feat/m7-docs`)**
  - Rewrite `README.md` with honest, concise copy, Mermaid architecture diagram, screenshots, setup, env vars, and scripts.
  - Provide exact `gh` CLI / GitHub web UI instructions for repository description, homepage URL, and topics (`nextjs`, `typescript`, `prisma`, `postgresql`, `portfolio`, `cms`, `tailwindcss`).

- **M8 — Deployment & Verification (`feat/m8-deploy`)**
  - Complete Vercel env var checklist (names only), preview deployment verification, production deployment, live smoke tests across public and admin flows, and documented rollback plan.
