import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/db";
import { hasDatabaseUrl } from "@/lib/env";
import { PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { readSnapshot } from "@/lib/snapshot";
import {
  hasPlaceholderTodo,
  isValidUploadedResumeUrl,
  sanitizeOptionalText,
  sanitizeProjectForPublic,
} from "@/lib/public-filters";
import type {
  SnapshotAchievement,
  SnapshotExperience,
  SnapshotPost,
  SnapshotProject,
  SnapshotSetting,
  SnapshotSkillCategory,
} from "@/lib/seed-data";

export { isValidUploadedResumeUrl };

async function withSnapshotFallback<T>(
  label: string,
  queryFn: () => Promise<T>,
  fallbackFn: () => T,
): Promise<T> {
  if (!hasDatabaseUrl()) {
    return fallbackFn();
  }
  try {
    return await queryFn();
  } catch (err) {
    console.warn(
      `[content:${label}] Database unreachable, serving snapshot fallback:`,
      err instanceof Error ? err.message : "unknown error",
    );
    return fallbackFn();
  }
}

export async function getPublicSetting(): Promise<SnapshotSetting> {
  "use cache";
  cacheLife("hours");
  cacheTag(PORTFOLIO_TAGS.settings);

  const normalize = (s: SnapshotSetting): SnapshotSetting => ({
    ...s,
    resumeUrl: isValidUploadedResumeUrl(s.resumeUrl) ? s.resumeUrl : "",
  });

  return withSnapshotFallback(
    "setting",
    async () => {
      const row = await prisma.setting.findUnique({ where: { id: "default" } });
      if (!row || row.deletedAt || row.status !== "PUBLISHED") {
        return normalize(readSnapshot().setting);
      }
      return normalize({
        siteTitle: row.siteTitle,
        siteDescription: row.siteDescription,
        heroChipText: row.heroChipText,
        showOpenToWork: row.showOpenToWork,
        heroHeading: row.heroHeading,
        heroSubheading: row.heroSubheading,
        aboutBio: row.aboutBio,
        aboutFocus: row.aboutFocus,
        avatarUrl: row.avatarUrl ?? "/me.jpg",
        resumeUrl: row.resumeUrl ?? "",
        resumeFilename: row.resumeFilename,
        contactEmail: row.contactEmail,
        githubUrl: row.githubUrl,
        linkedinUrl: row.linkedinUrl,
        siteUrl: row.siteUrl,
        navojitTitle: row.navojitTitle,
        navojitText: row.navojitText,
        footerText: row.footerText,
        defaultTheme: row.defaultTheme,
        showProjectsNav: row.showProjectsNav,
        showAboutNav: row.showAboutNav,
        showResumeNav: row.showResumeNav,
        showContactNav: row.showContactNav,
        showBlogNav: row.showBlogNav,
      });
    },
    () => normalize(readSnapshot().setting),
  );
}

export async function getPublicProjects(
  featuredOnly = false,
): Promise<SnapshotProject[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PORTFOLIO_TAGS.projects);

  const fromSnapshot = () =>
    readSnapshot()
      .projects.filter((p) => !featuredOnly || p.featured)
      .map(sanitizeProjectForPublic)
      .filter((p): p is SnapshotProject => p !== null);

  return withSnapshotFallback(
    "projects",
    async () => {
      const rows = await prisma.project.findMany({
        where: {
          status: "PUBLISHED",
          deletedAt: null,
          ...(featuredOnly ? { featured: true } : {}),
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        include: {
          images: {
            where: { status: "PUBLISHED", deletedAt: null },
            orderBy: { sortOrder: "asc" },
          },
        },
      });
      if (rows.length === 0) {
        return fromSnapshot();
      }
      return rows
        .map((p) =>
          sanitizeProjectForPublic({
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
          }),
        )
        .filter((p): p is SnapshotProject => p !== null);
    },
    fromSnapshot,
  );
}

export async function getPublicProjectBySlug(
  slug: string,
): Promise<SnapshotProject | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(PORTFOLIO_TAGS.projects);

  const projects = await getPublicProjects(false);
  return projects.find((p) => p.slug === slug) ?? null;
}

export async function getPublicSkillCategories(): Promise<
  SnapshotSkillCategory[]
> {
  "use cache";
  cacheLife("hours");
  cacheTag(PORTFOLIO_TAGS.skills);

  return withSnapshotFallback(
    "skills",
    async () => {
      const rows = await prisma.skillCategory.findMany({
        where: { status: "PUBLISHED", deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: {
          skills: {
            where: { status: "PUBLISHED", deletedAt: null },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          },
        },
      });
      if (rows.length === 0) return readSnapshot().skillCategories;
      return rows.map((cat) => ({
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
      }));
    },
    () => readSnapshot().skillCategories,
  );
}

export async function getPublicExperiences(): Promise<SnapshotExperience[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PORTFOLIO_TAGS.experiences);

  const filterClean = (items: SnapshotExperience[]) =>
    items.filter(
      (e) =>
        e.status === "PUBLISHED" &&
        !hasPlaceholderTodo(e.title) &&
        !hasPlaceholderTodo(e.description),
    );

  return withSnapshotFallback(
    "experiences",
    async () => {
      const rows = await prisma.experience.findMany({
        where: { status: "PUBLISHED", deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      });
      if (rows.length === 0) return filterClean(readSnapshot().experiences);
      return filterClean(
        rows.map((e) => ({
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
      );
    },
    () => filterClean(readSnapshot().experiences),
  );
}

export async function getPublicAchievements(): Promise<SnapshotAchievement[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PORTFOLIO_TAGS.achievements);

  const filterClean = (items: SnapshotAchievement[]) =>
    items.filter(
      (a) =>
        a.status === "PUBLISHED" &&
        !hasPlaceholderTodo(a.title) &&
        !hasPlaceholderTodo(a.description),
    );

  return withSnapshotFallback(
    "achievements",
    async () => {
      const rows = await prisma.achievement.findMany({
        where: { status: "PUBLISHED", deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      });
      return filterClean(
        rows.map((a) => ({
          id: a.id,
          title: a.title,
          issuer: a.issuer,
          year: a.year,
          description: a.description,
          url: a.url,
          status: a.status,
          sortOrder: a.sortOrder,
        })),
      );
    },
    () => filterClean(readSnapshot().achievements),
  );
}

export async function getPublicPosts(): Promise<SnapshotPost[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PORTFOLIO_TAGS.posts);

  const filterClean = (items: SnapshotPost[]) =>
    items.filter(
      (p) =>
        p.status === "PUBLISHED" &&
        !hasPlaceholderTodo(p.title) &&
        !hasPlaceholderTodo(p.content),
    );

  return withSnapshotFallback(
    "posts",
    async () => {
      const rows = await prisma.post.findMany({
        where: { status: "PUBLISHED", deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
        include: { tags: true },
      });
      return filterClean(
        rows.map((post) => ({
          id: post.id,
          title: post.title,
          slug: post.slug,
          summary: sanitizeOptionalText(post.summary),
          content: post.content,
          coverImage: post.coverImage,
          readTime: post.readTime,
          seoTitle: post.seoTitle,
          seoDescription: post.seoDescription,
          publishedAt: (post.publishedAt ?? post.createdAt).toISOString(),
          status: post.status,
          sortOrder: post.sortOrder,
          tags: post.tags.map((t) => t.name),
        })),
      );
    },
    () => filterClean(readSnapshot().posts),
  );
}

export async function getPublicPostBySlug(
  slug: string,
): Promise<SnapshotPost | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(PORTFOLIO_TAGS.posts);

  const posts = await getPublicPosts();
  return posts.find((p) => p.slug === slug) ?? null;
}
