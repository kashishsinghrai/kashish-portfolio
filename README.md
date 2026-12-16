# Developer Portfolio & CMS — Kashish Singh

Full-stack developer portfolio and private Content Management System built with Next.js 16, TypeScript, Tailwind CSS, Prisma, and PostgreSQL.

Live site: https://kashishsinghrai.vercel.app

## Overview

- **Static-first public site with on-demand revalidation:** Public pages render using Next.js 16 Cache Components (`'use cache'`, `cacheLife`, `cacheTag`) backed by PostgreSQL and a committed `content/snapshot.json` fallback so pages remain available even during database cold starts.
- **Private mobile-friendly admin CMS (`/admin`):** Manage projects (with Markdown overviews, case-study sections, screenshots, and drag-and-drop ordering), grouped skills, experience/training entries, draft-first achievements, blog posts, contact inbox messages (with CSV export), media uploads, and site settings.
- **Security controls:** Argon2id password hashing, database-backed HttpOnly sessions with revocation (`Sign out everywhere`), optional TOTP two-factor authentication, CSRF validation on admin mutations, login failure lockouts, per-IP rate limiting, strict Zod input schemas, and CSP/security headers.

## Architecture

```mermaid
flowchart LR
  Visitor["Public Visitor"] -->|Static Cache + ISR| PublicApp["Next.js App Router Public Routes"]
  Owner["Owner Mobile / Desktop"] -->|HttpOnly Session + CSRF + Optional TOTP| AdminApp["Private Admin CMS (/admin)"]
  PublicApp --> CacheLayer["Next.js Cache Components + snapshot.json Fallback"]
  CacheLayer --> Postgres["PostgreSQL (Prisma ORM)"]
  AdminApp -->|Server Actions + updateTag / revalidatePath| Postgres
  AdminApp --> Storage["Media Storage (Local / Supabase / Cloudinary)"]
  PublicApp --> ContactAPI["POST /api/contact (Zod + Honeypot + RateLimit)"]
  ContactAPI --> Postgres
  ContactAPI -.->|Optional| Resend["Resend Email Notification"]
```

## Screenshots

| Home (Dark) | Home (Light) |
| --- | --- |
| ![Home dark mode](./docs/screenshots/home-dark.png) | ![Home light mode](./docs/screenshots/home-light.png) |

| Project Case Study | Admin Sign In |
| --- | --- |
| ![Project case study page](./docs/screenshots/project-detail.png) | ![Admin login page](./docs/screenshots/admin-login.png) |

## Tech Stack

- **Framework:** Next.js 16 (App Router, Server Components, Server Actions, Cache Components)
- **Language & Validation:** TypeScript (strict mode), Zod, React Hook Form
- **Styling & UI:** Tailwind CSS v4, Radix UI, Lucide icons, `next-themes`, Framer Motion (`LazyMotion`), `@dnd-kit`, TanStack Table v9
- **Database:** PostgreSQL with Prisma ORM (`DATABASE_URL` pooler + `DIRECT_URL`)
- **Auth & Security:** Argon2id (`argon2`), HMAC-signed JWT/CSRF tokens, `otpauth` + `qrcode` (TOTP), sanitized Markdown (`remark-gfm`, `rehype-sanitize`, `shiki`)
- **Testing & CI:** Vitest, Testing Library, Playwright, GitHub Actions

## Local Setup

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/kashishsinghrai/kashish-portfolio.git
   cd kashish-portfolio
   npm install
   ```

2. Create a local `.env` from `.env.example` and configure your PostgreSQL connection and secrets:

   ```bash
   cp .env.example .env
   ```

3. Apply database migrations and seed initial portfolio data and owner account:

   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

   Visit `http://localhost:3000` for the public site and `http://localhost:3000/admin` for the CMS.

## Environment Variables

See `.env.example` for the complete template. Never commit `.env` files.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Production / CMS | PostgreSQL pooled connection string |
| `DIRECT_URL` | Migrations | Direct PostgreSQL connection string for Prisma CLI |
| `AUTH_SECRET` | Yes | Random hex/string secret (>= 32 chars) for signing sessions, CSRF tokens, and TOTP cipher key |
| `ADMIN_EMAIL` | Seed only | Single-owner email created by `npm run db:seed` |
| `ADMIN_PASSWORD` | Seed only | Initial admin password (>= 14 chars), hashed with Argon2id during seed |
| `DEV_ALLOWED_ORIGINS` | Dev only | Optional comma-separated LAN origins for `next dev` cross-origin HMR |
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical base URL used for metadata, sitemap, and same-origin checks |
| `RESEND_API_KEY` | Optional | Resend API key for forwarding contact submissions by email |
| `RESEND_FROM_EMAIL` | Optional | Sender header used by Resend |
| `CONTACT_TO_EMAIL` | Optional | Recipient address for contact form email notifications |
| `STORAGE_PROVIDER` | Optional | `local` (default dev), `supabase`, or `cloudinary` |
| `SUPABASE_URL` | If `supabase` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | If `supabase` | Service role key scoped to storage uploads |
| `SUPABASE_STORAGE_BUCKET` | If `supabase` | Public bucket name (`portfolio-media`) |
| `CLOUDINARY_CLOUD_NAME` | If `cloudinary` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | If `cloudinary` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | If `cloudinary` | Cloudinary API secret |

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Generate optimized production build |
| `npm run start` | Serve production build locally |
| `npm run lint` | Run ESLint across the repository |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm test` | Run Vitest unit and component tests |
| `npm run test:e2e` | Run Playwright end-to-end verification tests |
| `npm run db:seed` | Upsert owner account, seed initial data, and sync `content/snapshot.json` |
| `npm run db:backup` | Export current database tables into `backups/` before migrations |
| `npm run admin:reset-password` | Interactively reset the admin password (>= 14 chars), revoke all sessions, and log the audit event (needs `DATABASE_URL` only) |

## Repository Metadata Setup

Update the GitHub repository details (description, homepage, and topics) either in the GitHub repository **About** gear panel or with the GitHub CLI:

```bash
gh repo edit kashishsinghrai/kashish-portfolio \
  --description "Full-stack developer portfolio and private admin CMS built with Next.js 16, TypeScript, Prisma, and PostgreSQL." \
  --homepage "https://kashishsinghrai.vercel.app" \
  --add-topic nextjs,typescript,prisma,postgresql,portfolio,cms,tailwindcss
```

## License

Licensed under the [MIT License](./LICENSE).
