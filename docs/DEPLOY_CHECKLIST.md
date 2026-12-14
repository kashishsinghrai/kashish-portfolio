# Deployment Checklist & Rollback Plan

Zero-cost deployment target: **Vercel Hobby** + **Supabase / Neon PostgreSQL Free Tier** + optional **Resend** + optional **Supabase Storage / Cloudinary Free Tier**.

## 1. Vercel Environment Variables Checklist (Names Only)

Configure these variable names in **Vercel Project Settings → Environment Variables**. Never commit secret values to git.

### Required (Production & Preview)
- `DATABASE_URL` — PostgreSQL pooled connection string (`?pgbouncer=true` on Supabase pooler)
- `DIRECT_URL` — Direct PostgreSQL connection string for Prisma migrations
- `AUTH_SECRET` — Random cryptographic secret (>= 32 characters) for JWT sessions, CSRF HMACs, and encrypted TOTP secrets
- `NEXT_PUBLIC_SITE_URL` — Canonical URL (`https://kashishsinghrai.vercel.app` in Production; Vercel Preview URL or domain in Preview)

### Required for Initial Seed (`npm run db:seed` CLI / CI)
- `ADMIN_EMAIL` — Single-owner admin sign-in email (`kashishsingh.tech@gmail.com`)
- `ADMIN_PASSWORD` — Initial admin password (hashed with Argon2id; rotate after first login if needed)

### Optional Free Services
- `RESEND_API_KEY` — Resend email API key for contact notifications
- `RESEND_FROM_EMAIL` — Verified sender display header
- `CONTACT_TO_EMAIL` — Inbox address receiving notifications (`kashishsingh.tech@gmail.com`)
- `STORAGE_PROVIDER` — `supabase` or `cloudinary` in serverless production (`local` does not persist across Vercel invocations)
- `SUPABASE_URL` — Required when `STORAGE_PROVIDER=supabase`
- `SUPABASE_SERVICE_ROLE_KEY` — Required when `STORAGE_PROVIDER=supabase`
- `SUPABASE_STORAGE_BUCKET` — Public storage bucket name (`portfolio-media`)
- `CLOUDINARY_CLOUD_NAME` — Required when `STORAGE_PROVIDER=cloudinary`
- `CLOUDINARY_API_KEY` — Required when `STORAGE_PROVIDER=cloudinary`
- `CLOUDINARY_API_SECRET` — Required when `STORAGE_PROVIDER=cloudinary`

## 2. Database Backup, Migration & Seed

Run these steps against a maintenance window or staging database first (never run destructive `migrate reset` or `--force-reset`):

1. Export a JSON safety backup of existing tables before schema updates:
   ```bash
   npm run db:backup
   ```
2. Apply additive migrations:
   ```bash
   npx prisma migrate deploy
   ```
3. Seed ground-truth portfolio data and initial owner account (upserts cleanly):
   ```bash
   npm run db:seed
   ```

## 3. Preview Deploy & Verification

1. Push the feature branch to GitHub (`git push -u origin feat/m8-deploy`).
2. Confirm GitHub Actions CI (`quality` + `e2e`) passes cleanly on the branch.
3. Open the Vercel Preview Deployment generated for the branch.
4. Run the automated smoke test script against the preview URL:
   ```bash
   node scripts/smoke-check.mjs https://<preview-deployment-url>.vercel.app
   ```
5. Verify `/admin/login` works against the preview/staging database, create a test draft project, confirm `/projects` does not show drafts until published, and test contact form submission.

## 4. Production Deploy & Post-Deploy Smoke Test

1. Merge only after owner review & approval (`main` remains fast-forward / clean merge).
2. Trigger Vercel Production deployment from `main`.
3. Run the automated smoke test against production:
   ```bash
   node scripts/smoke-check.mjs https://kashishsinghrai.vercel.app
   ```
4. Manual checks in mobile browser (`~390px`) and desktop (`~1440px`):
   - Confirm dark/light theme toggle persists cleanly.
   - Download resume from `/resume` (`Kashish_Singh_Resume.pdf`).
   - Sign in at `/admin/login`, change password if seeded with a temporary value, enable optional TOTP 2FA on `/admin/security`, and review/publish Draft achievements or fill `"TODO: owner to fill"` project descriptions.

## 5. Rollback Plan

1. **Application rollback (instant, < 30 seconds):**
   In **Vercel Dashboard → Deployments**, open the previous stable deployment and select **Instant Rollback**. Because schema migrations in `prisma/migrations/0001_cms_rebuild/migration.sql` are strictly additive (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`), rolling back application code remains schema-compatible.
2. **Git rollback:**
   Revert the merge commit cleanly on `main` (`git revert -m 1 <merge-sha>`) and push rather than force-pushing.
3. **Credential / session containment:**
   If an admin credential or secret is suspected exposed:
   - Rotate `AUTH_SECRET` in Vercel immediately (invalidates all signed JWT & CSRF cookies globally).
   - Rotate `DATABASE_URL` / `DIRECT_URL` credentials in Supabase/Neon.
   - Sign in and click **Sign out everywhere** on `/admin/security` to revoke all server-side `Session` rows.
4. **Content recovery:**
   Restore individual soft-deleted items within 30 days from each CMS module's Trash section, or restore a full JSON snapshot exported from `/admin/security`.
