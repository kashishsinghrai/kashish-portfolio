-- Non-destructive additive migration for portfolio CMS rebuild.
-- Safe to apply onto an existing database containing legacy AdminUser / Project / BlogPost tables.

DO $$ BEGIN
  CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "SkillLevel" AS ENUM ('CORE', 'COMFORTABLE', 'LEARNING');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AdminUser (create if fresh DB, otherwise add new columns safely)
CREATE TABLE IF NOT EXISTS "AdminUser" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "name" TEXT,
  "role" TEXT NOT NULL DEFAULT 'OWNER',
  "totpSecret" TEXT,
  "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
  "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdminUser_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AdminUser_email_key" ON "AdminUser"("email");

ALTER TABLE "AdminUser" ADD COLUMN IF NOT EXISTS "totpSecret" TEXT;
ALTER TABLE "AdminUser" ADD COLUMN IF NOT EXISTS "totpEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AdminUser" ADD COLUMN IF NOT EXISTS "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "AdminUser" ADD COLUMN IF NOT EXISTS "lockedUntil" TIMESTAMP(3);

-- Session
CREATE TABLE IF NOT EXISTS "Session" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "userAgent" TEXT,
  "ipAddress" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "AdminUser"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE INDEX IF NOT EXISTS "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");
CREATE INDEX IF NOT EXISTS "Session_expiresAt_idx" ON "Session"("expiresAt");

-- Project (create if fresh DB, otherwise add additive columns without dropping legacy columns)
CREATE TABLE IF NOT EXISTS "Project" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "longDescription" TEXT NOT NULL DEFAULT '',
  "role" TEXT,
  "problem" TEXT,
  "approach" TEXT,
  "architectureDiagram" TEXT,
  "challenges" TEXT,
  "results" TEXT,
  "techTags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "liveUrl" TEXT,
  "githubUrl" TEXT,
  "docsUrl" TEXT,
  "coverImage" TEXT,
  "featured" BOOLEAN NOT NULL DEFAULT false,
  "startDate" TEXT,
  "endDate" TEXT,
  "metrics" JSONB,
  "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "slug" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "summary" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "longDescription" TEXT DEFAULT '';
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "role" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "problem" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "approach" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "architectureDiagram" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "challenges" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "results" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "techTags" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "liveUrl" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "githubUrl" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "docsUrl" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "coverImage" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "startDate" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "endDate" TEXT;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "metrics" JSONB;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED';
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

-- Backfill slug/summary/links for legacy Project rows if migrating from pre-M2 schema
UPDATE "Project"
SET "slug" = COALESCE("slug", regexp_replace(lower("title"), '[^a-z0-9]+', '-', 'g') || '-' || substr("id", 1, 6))
WHERE "slug" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "Project_slug_key" ON "Project"("slug");
CREATE INDEX IF NOT EXISTS "Project_slug_idx" ON "Project"("slug");
CREATE INDEX IF NOT EXISTS "Project_status_sortOrder_idx" ON "Project"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Project_featured_status_sortOrder_idx" ON "Project"("featured", "status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Project_deletedAt_idx" ON "Project"("deletedAt");

-- ProjectImage
CREATE TABLE IF NOT EXISTS "ProjectImage" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "alt" TEXT NOT NULL,
  "caption" TEXT,
  "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "ProjectImage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProjectImage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "ProjectImage_projectId_status_sortOrder_idx" ON "ProjectImage"("projectId", "status", "sortOrder");
CREATE INDEX IF NOT EXISTS "ProjectImage_deletedAt_idx" ON "ProjectImage"("deletedAt");

-- SkillCategory & Skill
CREATE TABLE IF NOT EXISTS "SkillCategory" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "SkillCategory_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SkillCategory_name_key" ON "SkillCategory"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "SkillCategory_slug_key" ON "SkillCategory"("slug");
CREATE INDEX IF NOT EXISTS "SkillCategory_slug_idx" ON "SkillCategory"("slug");
CREATE INDEX IF NOT EXISTS "SkillCategory_status_sortOrder_idx" ON "SkillCategory"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "SkillCategory_deletedAt_idx" ON "SkillCategory"("deletedAt");

CREATE TABLE IF NOT EXISTS "Skill" (
  "id" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "level" "SkillLevel" NOT NULL DEFAULT 'CORE',
  "icon" TEXT,
  "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Skill_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Skill_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "SkillCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Skill_categoryId_name_key" ON "Skill"("categoryId", "name");
CREATE INDEX IF NOT EXISTS "Skill_categoryId_status_sortOrder_idx" ON "Skill"("categoryId", "status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Skill_status_sortOrder_idx" ON "Skill"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Skill_deletedAt_idx" ON "Skill"("deletedAt");

-- Experience & Achievement
CREATE TABLE IF NOT EXISTS "Experience" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "organization" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "startDate" TEXT NOT NULL,
  "endDate" TEXT,
  "description" TEXT NOT NULL,
  "certificateRef" TEXT,
  "certificateUrl" TEXT,
  "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Experience_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Experience_status_sortOrder_idx" ON "Experience"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Experience_deletedAt_idx" ON "Experience"("deletedAt");

CREATE TABLE IF NOT EXISTS "Achievement" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "issuer" TEXT NOT NULL,
  "year" TEXT NOT NULL,
  "description" TEXT,
  "url" TEXT,
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Achievement_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Achievement_status_sortOrder_idx" ON "Achievement"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Achievement_deletedAt_idx" ON "Achievement"("deletedAt");

-- Post & Tag
CREATE TABLE IF NOT EXISTS "Post" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "summary" TEXT,
  "content" TEXT NOT NULL,
  "coverImage" TEXT,
  "readTime" INTEGER NOT NULL DEFAULT 5,
  "seoTitle" TEXT,
  "seoDescription" TEXT,
  "publishedAt" TIMESTAMP(3),
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Post_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Post_slug_key" ON "Post"("slug");
CREATE INDEX IF NOT EXISTS "Post_slug_idx" ON "Post"("slug");
CREATE INDEX IF NOT EXISTS "Post_status_sortOrder_idx" ON "Post"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Post_deletedAt_idx" ON "Post"("deletedAt");

CREATE TABLE IF NOT EXISTS "Tag" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Tag_name_key" ON "Tag"("name");
CREATE UNIQUE INDEX IF NOT EXISTS "Tag_slug_key" ON "Tag"("slug");
CREATE INDEX IF NOT EXISTS "Tag_slug_idx" ON "Tag"("slug");
CREATE INDEX IF NOT EXISTS "Tag_status_sortOrder_idx" ON "Tag"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Tag_deletedAt_idx" ON "Tag"("deletedAt");

CREATE TABLE IF NOT EXISTS "_PostToTag" (
  "A" TEXT NOT NULL,
  "B" TEXT NOT NULL,
  CONSTRAINT "_PostToTag_AB_pkey" PRIMARY KEY ("A", "B"),
  CONSTRAINT "_PostToTag_A_fkey" FOREIGN KEY ("A") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "_PostToTag_B_fkey" FOREIGN KEY ("B") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "_PostToTag_B_index" ON "_PostToTag"("B");

-- Message & Media & Setting & AuditLog & RateLimit
CREATE TABLE IF NOT EXISTS "Message" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "subject" TEXT,
  "body" TEXT NOT NULL,
  "read" BOOLEAN NOT NULL DEFAULT false,
  "archived" BOOLEAN NOT NULL DEFAULT false,
  "ipHash" TEXT,
  "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Message_read_archived_createdAt_idx" ON "Message"("read", "archived", "createdAt");
CREATE INDEX IF NOT EXISTS "Message_status_sortOrder_idx" ON "Message"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Message_deletedAt_idx" ON "Message"("deletedAt");

CREATE TABLE IF NOT EXISTS "Media" (
  "id" TEXT NOT NULL,
  "filename" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "alt" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'local',
  "storageKey" TEXT,
  "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Media_status_sortOrder_idx" ON "Media"("status", "sortOrder");
CREATE INDEX IF NOT EXISTS "Media_deletedAt_idx" ON "Media"("deletedAt");

CREATE TABLE IF NOT EXISTS "Setting" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "siteTitle" TEXT NOT NULL DEFAULT 'Kashish Singh | Full-Stack Developer',
  "siteDescription" TEXT NOT NULL DEFAULT 'B.Tech CSE student (2028) building web and mobile apps with Next.js, Node.js, Flutter and Python. Open to internships.',
  "heroChipText" TEXT NOT NULL DEFAULT 'Open to internships | Ahmedabad, India',
  "showOpenToWork" BOOLEAN NOT NULL DEFAULT true,
  "heroHeading" TEXT NOT NULL DEFAULT 'Hi, I''m Kashish Singh.',
  "heroSubheading" TEXT NOT NULL DEFAULT 'I build full-stack web and mobile products with a focus on backend systems: authentication, databases and APIs.',
  "aboutBio" TEXT NOT NULL DEFAULT '',
  "aboutFocus" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "avatarUrl" TEXT,
  "resumeUrl" TEXT,
  "resumeFilename" TEXT NOT NULL DEFAULT 'Kashish_Singh_Resume.pdf',
  "contactEmail" TEXT NOT NULL DEFAULT 'kashishsingh.tech@gmail.com',
  "githubUrl" TEXT NOT NULL DEFAULT 'https://github.com/kashishsinghrai',
  "linkedinUrl" TEXT NOT NULL DEFAULT 'https://www.linkedin.com/in/kashishsinghrai',
  "siteUrl" TEXT NOT NULL DEFAULT 'https://kashishsinghrai.vercel.app',
  "navojitTitle" TEXT NOT NULL DEFAULT 'Navojit Technologies',
  "navojitText" TEXT NOT NULL DEFAULT 'Navojit Technologies, my software services proprietorship (est. 2025).',
  "footerText" TEXT NOT NULL DEFAULT 'Kashish Singh — Backend-focused full-stack developer based in Ahmedabad, India.',
  "defaultTheme" TEXT NOT NULL DEFAULT 'dark',
  "showProjectsNav" BOOLEAN NOT NULL DEFAULT true,
  "showAboutNav" BOOLEAN NOT NULL DEFAULT true,
  "showResumeNav" BOOLEAN NOT NULL DEFAULT true,
  "showContactNav" BOOLEAN NOT NULL DEFAULT true,
  "showBlogNav" BOOLEAN NOT NULL DEFAULT true,
  "status" "ContentStatus" NOT NULL DEFAULT 'PUBLISHED',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3),
  CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Setting_status_sortOrder_idx" ON "Setting"("status", "sortOrder");

CREATE TABLE IF NOT EXISTS "AuditLog" (
  "id" TEXT NOT NULL,
  "actorId" TEXT,
  "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT,
  "summary" TEXT NOT NULL,
  "metadata" JSONB,
  "ipAddress" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "AuditLog_entityType_createdAt_idx" ON "AuditLog"("entityType", "createdAt");
CREATE INDEX IF NOT EXISTS "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

CREATE TABLE IF NOT EXISTS "RateLimit" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 1,
  "windowStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "RateLimit_key_key" ON "RateLimit"("key");
CREATE INDEX IF NOT EXISTS "RateLimit_expiresAt_idx" ON "RateLimit"("expiresAt");
