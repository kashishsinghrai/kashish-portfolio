"use server";

import { writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { invalidatePortfolioTags, PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { queryLiveSnapshot, seedPortfolioContent } from "@/lib/seed-content";

const backupSchema = z.object({
  exportedAt: z.string(),
  version: z.number().int().min(1),
  setting: z.record(z.string(), z.unknown()).nullable(),
  projects: z.array(z.record(z.string(), z.unknown())).default([]),
  skillCategories: z.array(z.record(z.string(), z.unknown())).default([]),
  experiences: z.array(z.record(z.string(), z.unknown())).default([]),
  achievements: z.array(z.record(z.string(), z.unknown())).default([]),
  posts: z.array(z.record(z.string(), z.unknown())).default([]),
});

function invalidateAllContentTags() {
  invalidatePortfolioTags(
    [
      PORTFOLIO_TAGS.settings,
      PORTFOLIO_TAGS.projects,
      PORTFOLIO_TAGS.skills,
      PORTFOLIO_TAGS.experiences,
      PORTFOLIO_TAGS.achievements,
      PORTFOLIO_TAGS.posts,
    ],
    ["/", "/projects", "/about", "/blog", "/contact", "/resume", "/sitemap.xml"],
  );
}

export async function exportPortfolioBackupAction(csrfToken?: string) {
  const session = await requireAuth(csrfToken);

  const [setting, projects, skillCategories, experiences, achievements, posts] =
    await Promise.all([
      prisma.setting.findUnique({ where: { id: "default" } }),
      prisma.project.findMany({
        include: { images: { orderBy: { sortOrder: "asc" } } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      }),
      prisma.skillCategory.findMany({
        include: { skills: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] } },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      prisma.experience.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      }),
      prisma.achievement.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      }),
      prisma.post.findMany({
        include: { tags: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      }),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    version: 1,
    setting,
    projects,
    skillCategories,
    experiences,
    achievements,
    posts,
  };

  await recordAuditLog({
    actorId: session.sub,
    action: "EXPORT_BACKUP_JSON",
    entityType: "Backup",
    summary: `Exported full CMS content backup (${projects.length} projects, ${posts.length} posts)`,
  });

  return {
    json: JSON.stringify(payload, null, 2),
    filename: `kashish-portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`,
  };
}

export async function importPortfolioBackupAction(
  rawJson: string,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const rawObj: unknown = JSON.parse(rawJson);
  const parsed = backupSchema.parse(rawObj);

  await prisma.$transaction(async (tx) => {
    if (parsed.setting) {
      const s = parsed.setting as Record<string, unknown>;
      await tx.setting.upsert({
        where: { id: "default" },
        update: {
          siteTitle: String(s.siteTitle ?? "Kashish Singh | Full-Stack Developer"),
          siteDescription: String(s.siteDescription ?? ""),
          heroChipText: String(s.heroChipText ?? ""),
          showOpenToWork: Boolean(s.showOpenToWork ?? true),
          heroHeading: String(s.heroHeading ?? "Hi, I'm Kashish Singh."),
          heroSubheading: String(s.heroSubheading ?? ""),
          aboutBio: String(s.aboutBio ?? ""),
          aboutFocus: Array.isArray(s.aboutFocus) ? s.aboutFocus.map(String) : [],
          avatarUrl: s.avatarUrl ? String(s.avatarUrl) : "/me.jpg",
          resumeUrl: s.resumeUrl ? String(s.resumeUrl) : "/Kashish_Singh_Resume.pdf",
          resumeFilename: String(s.resumeFilename ?? "Kashish_Singh_Resume.pdf"),
          contactEmail: String(s.contactEmail ?? "kashishsingh.tech@gmail.com"),
          githubUrl: String(s.githubUrl ?? "https://github.com/kashishsinghrai"),
          linkedinUrl: String(
            s.linkedinUrl ?? "https://www.linkedin.com/in/kashishsinghrai",
          ),
          siteUrl: String(s.siteUrl ?? "https://kashishsinghrai.vercel.app"),
          navojitTitle: String(s.navojitTitle ?? "Navojit Technologies"),
          navojitText: String(s.navojitText ?? ""),
          footerText: String(s.footerText ?? ""),
          defaultTheme: String(s.defaultTheme ?? "dark"),
          showProjectsNav: Boolean(s.showProjectsNav ?? true),
          showAboutNav: Boolean(s.showAboutNav ?? true),
          showResumeNav: Boolean(s.showResumeNav ?? true),
          showContactNav: Boolean(s.showContactNav ?? true),
          showBlogNav: Boolean(s.showBlogNav ?? true),
        },
        create: {
          id: "default",
          siteTitle: String(s.siteTitle ?? "Kashish Singh | Full-Stack Developer"),
          siteDescription: String(s.siteDescription ?? ""),
          heroChipText: String(s.heroChipText ?? ""),
          showOpenToWork: Boolean(s.showOpenToWork ?? true),
          heroHeading: String(s.heroHeading ?? "Hi, I'm Kashish Singh."),
          heroSubheading: String(s.heroSubheading ?? ""),
          aboutBio: String(s.aboutBio ?? ""),
          aboutFocus: Array.isArray(s.aboutFocus) ? s.aboutFocus.map(String) : [],
          avatarUrl: s.avatarUrl ? String(s.avatarUrl) : "/me.jpg",
          resumeUrl: s.resumeUrl ? String(s.resumeUrl) : "/Kashish_Singh_Resume.pdf",
          resumeFilename: String(s.resumeFilename ?? "Kashish_Singh_Resume.pdf"),
          contactEmail: String(s.contactEmail ?? "kashishsingh.tech@gmail.com"),
          githubUrl: String(s.githubUrl ?? "https://github.com/kashishsinghrai"),
          linkedinUrl: String(
            s.linkedinUrl ?? "https://www.linkedin.com/in/kashishsinghrai",
          ),
          siteUrl: String(s.siteUrl ?? "https://kashishsinghrai.vercel.app"),
          navojitTitle: String(s.navojitTitle ?? "Navojit Technologies"),
          navojitText: String(s.navojitText ?? ""),
          footerText: String(s.footerText ?? ""),
          defaultTheme: String(s.defaultTheme ?? "dark"),
        },
      });
    }

    for (const proj of parsed.projects) {
      const slug = String(proj.slug ?? "");
      if (!slug) continue;
      await tx.project.upsert({
        where: { slug },
        update: {
          title: String(proj.title ?? slug),
          summary: String(proj.summary ?? ""),
          longDescription: String(proj.longDescription ?? ""),
          role: proj.role ? String(proj.role) : null,
          problem: proj.problem ? String(proj.problem) : null,
          approach: proj.approach ? String(proj.approach) : null,
          architectureDiagram: proj.architectureDiagram
            ? String(proj.architectureDiagram)
            : null,
          challenges: proj.challenges ? String(proj.challenges) : null,
          results: proj.results ? String(proj.results) : null,
          techTags: Array.isArray(proj.techTags) ? proj.techTags.map(String) : [],
          liveUrl: proj.liveUrl ? String(proj.liveUrl) : null,
          githubUrl: proj.githubUrl ? String(proj.githubUrl) : null,
          docsUrl: proj.docsUrl ? String(proj.docsUrl) : null,
          coverImage: proj.coverImage ? String(proj.coverImage) : null,
          featured: Boolean(proj.featured),
          startDate: proj.startDate ? String(proj.startDate) : null,
          endDate: proj.endDate ? String(proj.endDate) : null,
          status: proj.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
          sortOrder: Number(proj.sortOrder ?? 0),
          deletedAt: null,
        },
        create: {
          slug,
          title: String(proj.title ?? slug),
          summary: String(proj.summary ?? ""),
          longDescription: String(proj.longDescription ?? ""),
          role: proj.role ? String(proj.role) : null,
          problem: proj.problem ? String(proj.problem) : null,
          approach: proj.approach ? String(proj.approach) : null,
          architectureDiagram: proj.architectureDiagram
            ? String(proj.architectureDiagram)
            : null,
          challenges: proj.challenges ? String(proj.challenges) : null,
          results: proj.results ? String(proj.results) : null,
          techTags: Array.isArray(proj.techTags) ? proj.techTags.map(String) : [],
          liveUrl: proj.liveUrl ? String(proj.liveUrl) : null,
          githubUrl: proj.githubUrl ? String(proj.githubUrl) : null,
          docsUrl: proj.docsUrl ? String(proj.docsUrl) : null,
          coverImage: proj.coverImage ? String(proj.coverImage) : null,
          featured: Boolean(proj.featured),
          startDate: proj.startDate ? String(proj.startDate) : null,
          endDate: proj.endDate ? String(proj.endDate) : null,
          status: proj.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
          sortOrder: Number(proj.sortOrder ?? 0),
        },
      });
    }

    for (const cat of parsed.skillCategories) {
      const slug = String(cat.slug ?? "");
      if (!slug) continue;
      const savedCat = await tx.skillCategory.upsert({
        where: { slug },
        update: {
          name: String(cat.name ?? slug),
          sortOrder: Number(cat.sortOrder ?? 0),
          status: cat.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
          deletedAt: null,
        },
        create: {
          slug,
          name: String(cat.name ?? slug),
          sortOrder: Number(cat.sortOrder ?? 0),
          status: cat.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
        },
      });

      const skills = Array.isArray(cat.skills)
        ? (cat.skills as Array<Record<string, unknown>>)
        : [];
      for (const sk of skills) {
        const name = String(sk.name ?? "");
        if (!name) continue;
        const level =
          sk.level === "COMFORTABLE" || sk.level === "LEARNING"
            ? sk.level
            : "CORE";
        await tx.skill.upsert({
          where: { categoryId_name: { categoryId: savedCat.id, name } },
          update: {
            level,
            icon: sk.icon ? String(sk.icon) : null,
            sortOrder: Number(sk.sortOrder ?? 0),
            status: sk.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
            deletedAt: null,
          },
          create: {
            categoryId: savedCat.id,
            name,
            level,
            icon: sk.icon ? String(sk.icon) : null,
            sortOrder: Number(sk.sortOrder ?? 0),
            status: sk.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
          },
        });
      }
    }

    for (const exp of parsed.experiences) {
      const id = exp.id ? String(exp.id) : undefined;
      if (!id) continue;
      await tx.experience.upsert({
        where: { id },
        update: {
          title: String(exp.title ?? ""),
          organization: String(exp.organization ?? ""),
          type: String(exp.type ?? "Training"),
          startDate: String(exp.startDate ?? ""),
          endDate: exp.endDate ? String(exp.endDate) : null,
          description: String(exp.description ?? ""),
          certificateRef: exp.certificateRef
            ? String(exp.certificateRef)
            : null,
          certificateUrl: exp.certificateUrl
            ? String(exp.certificateUrl)
            : null,
          status: exp.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
          sortOrder: Number(exp.sortOrder ?? 0),
          deletedAt: null,
        },
        create: {
          id,
          title: String(exp.title ?? ""),
          organization: String(exp.organization ?? ""),
          type: String(exp.type ?? "Training"),
          startDate: String(exp.startDate ?? ""),
          endDate: exp.endDate ? String(exp.endDate) : null,
          description: String(exp.description ?? ""),
          certificateRef: exp.certificateRef
            ? String(exp.certificateRef)
            : null,
          certificateUrl: exp.certificateUrl
            ? String(exp.certificateUrl)
            : null,
          status: exp.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
          sortOrder: Number(exp.sortOrder ?? 0),
        },
      });
    }

    for (const ach of parsed.achievements) {
      const id = ach.id ? String(ach.id) : undefined;
      if (!id) continue;
      await tx.achievement.upsert({
        where: { id },
        update: {
          title: String(ach.title ?? ""),
          issuer: String(ach.issuer ?? ""),
          year: String(ach.year ?? ""),
          description: ach.description ? String(ach.description) : null,
          url: ach.url ? String(ach.url) : null,
          status: ach.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          sortOrder: Number(ach.sortOrder ?? 0),
          deletedAt: null,
        },
        create: {
          id,
          title: String(ach.title ?? ""),
          issuer: String(ach.issuer ?? ""),
          year: String(ach.year ?? ""),
          description: ach.description ? String(ach.description) : null,
          url: ach.url ? String(ach.url) : null,
          status: ach.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          sortOrder: Number(ach.sortOrder ?? 0),
        },
      });
    }

    for (const post of parsed.posts) {
      const slug = String(post.slug ?? "");
      if (!slug) continue;
      await tx.post.upsert({
        where: { slug },
        update: {
          title: String(post.title ?? slug),
          summary: post.summary ? String(post.summary) : null,
          content: String(post.content ?? ""),
          coverImage: post.coverImage ? String(post.coverImage) : null,
          readTime: Number(post.readTime ?? 5),
          seoTitle: post.seoTitle ? String(post.seoTitle) : null,
          seoDescription: post.seoDescription
            ? String(post.seoDescription)
            : null,
          status: post.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          sortOrder: Number(post.sortOrder ?? 0),
          deletedAt: null,
        },
        create: {
          slug,
          title: String(post.title ?? slug),
          summary: post.summary ? String(post.summary) : null,
          content: String(post.content ?? ""),
          coverImage: post.coverImage ? String(post.coverImage) : null,
          readTime: Number(post.readTime ?? 5),
          seoTitle: post.seoTitle ? String(post.seoTitle) : null,
          seoDescription: post.seoDescription
            ? String(post.seoDescription)
            : null,
          status: post.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
          sortOrder: Number(post.sortOrder ?? 0),
        },
      });
    }
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "IMPORT_BACKUP_JSON",
    entityType: "Backup",
    summary: `Imported CMS backup (${parsed.projects.length} projects, ${parsed.posts.length} posts)`,
  });

  invalidateAllContentTags();
  return { success: true };
}

export async function reseedGroundTruthAction(csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  await seedPortfolioContent(prisma);

  await recordAuditLog({
    actorId: session.sub,
    action: "RESEED_GROUND_TRUTH",
    entityType: "Backup",
    summary: "Re-seeded ground-truth portfolio content without modifying credentials",
  });

  invalidateAllContentTags();
  return { success: true };
}

export async function syncLocalSnapshotAction(csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  if (process.env.VERCEL === "1") {
    throw new Error(
      "Snapshot file sync cannot write to the filesystem in deployed serverless environments. Run npm run db:seed locally to update content/snapshot.json.",
    );
  }

  const snapshot = await queryLiveSnapshot(prisma);
  if (!snapshot) {
    throw new Error("No settings found in database to snapshot.");
  }

  const snapshotPath = path.join(process.cwd(), "content", "snapshot.json");
  writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2) + "\n", "utf-8");

  await recordAuditLog({
    actorId: session.sub,
    action: "SYNC_SNAPSHOT_JSON",
    entityType: "Backup",
    summary: "Updated content/snapshot.json from database",
  });

  return { success: true, generatedAt: snapshot.generatedAt };
}
