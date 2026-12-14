import type { PrismaClient } from "@prisma/client";
import {
  GROUND_TRUTH_ACHIEVEMENTS,
  GROUND_TRUTH_EXPERIENCES,
  GROUND_TRUTH_PROJECTS,
  GROUND_TRUTH_SETTING,
  GROUND_TRUTH_SKILL_CATEGORIES,
  type PortfolioSnapshot,
} from "@/lib/seed-data";

/**
 * Idempotently seeds or restores ground-truth portfolio content without
 * touching admin credentials, sessions, messages, or audit logs.
 */
export async function seedPortfolioContent(
  prisma: PrismaClient,
): Promise<void> {
  await prisma.setting.upsert({
    where: { id: "default" },
    update: GROUND_TRUTH_SETTING,
    create: {
      id: "default",
      ...GROUND_TRUTH_SETTING,
    },
  });

  for (const p of GROUND_TRUTH_PROJECTS) {
    await prisma.project.upsert({
      where: { slug: p.slug },
      update: {
        title: p.title,
        summary: p.summary,
        longDescription: p.longDescription,
        role: p.role,
        problem: p.problem,
        approach: p.approach,
        architectureDiagram: p.architectureDiagram,
        challenges: p.challenges,
        results: p.results,
        techTags: p.techTags,
        liveUrl: p.liveUrl,
        githubUrl: p.githubUrl,
        docsUrl: p.docsUrl,
        coverImage: p.coverImage,
        featured: p.featured,
        startDate: p.startDate,
        endDate: p.endDate,
        status: p.status,
        sortOrder: p.sortOrder,
        deletedAt: null,
      },
      create: {
        title: p.title,
        slug: p.slug,
        summary: p.summary,
        longDescription: p.longDescription,
        role: p.role,
        problem: p.problem,
        approach: p.approach,
        architectureDiagram: p.architectureDiagram,
        challenges: p.challenges,
        results: p.results,
        techTags: p.techTags,
        liveUrl: p.liveUrl,
        githubUrl: p.githubUrl,
        docsUrl: p.docsUrl,
        coverImage: p.coverImage,
        featured: p.featured,
        startDate: p.startDate,
        endDate: p.endDate,
        status: p.status,
        sortOrder: p.sortOrder,
      },
    });
  }

  for (const cat of GROUND_TRUTH_SKILL_CATEGORIES) {
    const savedCategory = await prisma.skillCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        sortOrder: cat.sortOrder,
        status: "PUBLISHED",
        deletedAt: null,
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        sortOrder: cat.sortOrder,
        status: "PUBLISHED",
      },
    });

    for (const sk of cat.skills) {
      await prisma.skill.upsert({
        where: {
          categoryId_name: {
            categoryId: savedCategory.id,
            name: sk.name,
          },
        },
        update: {
          level: sk.level,
          icon: sk.icon,
          sortOrder: sk.sortOrder,
          status: "PUBLISHED",
          deletedAt: null,
        },
        create: {
          categoryId: savedCategory.id,
          name: sk.name,
          level: sk.level,
          icon: sk.icon,
          sortOrder: sk.sortOrder,
          status: "PUBLISHED",
        },
      });
    }
  }

  for (const exp of GROUND_TRUTH_EXPERIENCES) {
    await prisma.experience.upsert({
      where: { id: exp.id },
      update: {
        title: exp.title,
        organization: exp.organization,
        type: exp.type,
        startDate: exp.startDate,
        endDate: exp.endDate,
        description: exp.description,
        certificateRef: exp.certificateRef,
        certificateUrl: exp.certificateUrl,
        status: exp.status,
        sortOrder: exp.sortOrder,
        deletedAt: null,
      },
      create: exp,
    });
  }

  for (const ach of GROUND_TRUTH_ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { id: ach.id },
      update: {
        title: ach.title,
        issuer: ach.issuer,
        year: ach.year,
        description: ach.description,
        url: ach.url,
        status: ach.status,
        sortOrder: ach.sortOrder,
        deletedAt: null,
      },
      create: ach,
    });
  }
}

export async function queryLiveSnapshot(
  prisma: PrismaClient,
): Promise<PortfolioSnapshot | null> {
  const [setting, projects, categories, experiences, achievements, posts] =
    await Promise.all([
      prisma.setting.findUnique({ where: { id: "default" } }),
      prisma.project.findMany({
        where: { deletedAt: null, status: "PUBLISHED" },
        include: {
          images: {
            where: { deletedAt: null, status: "PUBLISHED" },
            orderBy: { sortOrder: "asc" },
          },
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      }),
      prisma.skillCategory.findMany({
        where: { deletedAt: null, status: "PUBLISHED" },
        include: {
          skills: {
            where: { deletedAt: null, status: "PUBLISHED" },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          },
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
      prisma.experience.findMany({
        where: { deletedAt: null, status: "PUBLISHED" },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      }),
      prisma.achievement.findMany({
        where: { deletedAt: null, status: "PUBLISHED" },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      }),
      prisma.post.findMany({
        where: { deletedAt: null, status: "PUBLISHED" },
        include: {
          tags: { where: { deletedAt: null } },
        },
        orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
      }),
    ]);

  if (!setting) return null;

  return {
    generatedAt: new Date().toISOString(),
    setting: {
      siteTitle: setting.siteTitle,
      siteDescription: setting.siteDescription,
      heroChipText: setting.heroChipText,
      showOpenToWork: setting.showOpenToWork,
      heroHeading: setting.heroHeading,
      heroSubheading: setting.heroSubheading,
      aboutBio: setting.aboutBio,
      aboutFocus: setting.aboutFocus,
      avatarUrl: setting.avatarUrl ?? "/me.jpg",
      resumeUrl: setting.resumeUrl ?? "/Kashish_Singh_Resume.pdf",
      resumeFilename: setting.resumeFilename,
      contactEmail: setting.contactEmail,
      githubUrl: setting.githubUrl,
      linkedinUrl: setting.linkedinUrl,
      siteUrl: setting.siteUrl,
      navojitTitle: setting.navojitTitle,
      navojitText: setting.navojitText,
      footerText: setting.footerText,
      defaultTheme: setting.defaultTheme,
      showProjectsNav: setting.showProjectsNav,
      showAboutNav: setting.showAboutNav,
      showResumeNav: setting.showResumeNav,
      showContactNav: setting.showContactNav,
      showBlogNav: setting.showBlogNav,
    },
    projects: projects.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      summary: p.summary,
      longDescription: p.longDescription,
      role: p.role,
      problem: p.problem,
      approach: p.approach,
      architectureDiagram: p.architectureDiagram,
      challenges: p.challenges,
      results: p.results,
      techTags: p.techTags,
      liveUrl: p.liveUrl,
      githubUrl: p.githubUrl,
      docsUrl: p.docsUrl,
      coverImage: p.coverImage,
      featured: p.featured,
      startDate: p.startDate,
      endDate: p.endDate,
      status: p.status,
      sortOrder: p.sortOrder,
      images: p.images.map((img) => ({
        id: img.id,
        url: img.url,
        alt: img.alt,
        caption: img.caption,
        sortOrder: img.sortOrder,
      })),
    })),
    skillCategories: categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      sortOrder: cat.sortOrder,
      skills: cat.skills.map((s) => ({
        id: s.id,
        name: s.name,
        level: s.level,
        icon: s.icon,
        sortOrder: s.sortOrder,
      })),
    })),
    experiences: experiences.map((e) => ({
      id: e.id,
      title: e.title,
      organization: e.organization,
      type: e.type,
      startDate: e.startDate,
      endDate: e.endDate,
      description: e.description,
      certificateRef: e.certificateRef,
      certificateUrl: e.certificateUrl,
      status: e.status,
      sortOrder: e.sortOrder,
    })),
    achievements: achievements.map((a) => ({
      id: a.id,
      title: a.title,
      issuer: a.issuer,
      year: a.year,
      description: a.description,
      url: a.url,
      status: a.status,
      sortOrder: a.sortOrder,
    })),
    posts: posts.map((post) => ({
      id: post.id,
      title: post.title,
      slug: post.slug,
      summary: post.summary,
      content: post.content,
      coverImage: post.coverImage,
      readTime: post.readTime,
      seoTitle: post.seoTitle,
      seoDescription: post.seoDescription,
      publishedAt: post.publishedAt?.toISOString() ?? null,
      status: post.status,
      sortOrder: post.sortOrder,
      tags: post.tags.map((t) => t.name),
    })),
  };
}
