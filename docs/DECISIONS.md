# Engineering Decision Log

## M0 — Audit
- **Secrets scanning without `gitleaks`:** Since `gitleaks` is not installed on `PATH`, ran a custom Python scanner across all 46 commits and 337 unique git text blobs. Identified hardcoded admin credentials in historical commit `9d022d3` (`src/app/api/setup-admin/route.ts`, deleted in `0ce1318`); logged rotation requirement without rewriting git history.
- **Public resume replacement:** The original `public/Kashish_Singh_Resume.pdf` exposed a phone number (`+91-7267011705`), outdated email, and `Founder & CEO` title. Replaced with a clean fallback PDF generated strictly from verified facts.

## M1 — Foundation & Safety
- **Branching strategy:** Stacked milestone branches (`main -> feat/m1-foundation -> ...`) so `main` stays untouched until final approval.
- **Tailwind CSS v4 tokens:** Removed obsolete `tailwind.config.ts` and mapped dark (`#070B14`) and light (`#F7F9FC`) palettes directly via `@theme inline` and CSS custom properties in `src/app/globals.css`, pairing `#070B14` foreground text on dark primary `#4C8DFF` buttons and `#FFFFFF` on light `#185ABE` buttons to preserve WCAG AA contrast.
- **Session & CSRF boundary:** Removed `"use server"` from `src/lib/session.ts` so `getVerifiedSession()` cannot be invoked by clients; moved `checkAuthAction` and `logoutAction` to `src/lib/actions/auth.ts`; stripped `access_token` from `/api/auth` JSON response; enforced `AUTH_SECRET` >= 32 chars in `src/lib/env.ts` with no fallback secret; added `src/proxy.ts` (Next.js 16 replacement for `middleware.ts`).
- **Database safety & defaults:** Configured a separate local development database URI in gitignored `.env`, deferred schema changes to M2 (non-destructive migration), defaulted free-tier services to PostgreSQL-backed rate limiting + local/Supabase Storage adapter + optional Resend notification, and seeded Achievements as drafts until reviewed in Admin.
