"use server";

import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { invalidatePortfolioTags, PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { getTrashCutoffDate } from "@/lib/trash";
import {
  contentStatusSchema,
  recordIdSchema,
  safeUrlSchema,
  slugSchema,
} from "@/lib/validation";

const screenshotSchema = z.object({
  url: safeUrlSchema.refine((v) => v.length > 0, "Screenshot URL is required."),
  alt: z.string().trim().min(2, "Alt text is required.").max(200),
  caption: z.string().trim().max(300).optional().default(""),
});

const metricSchema = z.object({
  label: z.string().trim().min(1).max(60),
  value: z.string().trim().min(1).max(80),
});

const projectInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(120),
  slug: slugSchema,
  summary: z.string().trim().min(1, "Summary is required.").max(500),
  longDescription: z
    .string()
    .trim()
    .min(1, "Description is required.")
    .max(25000),
  role: z.string().trim().max(120).optional().nullable(),
  problem: z.string().trim().max(10000).optional().nullable(),
  approach: z.string().trim().max(10000).optional().nullable(),
  architectureDiagram: z.string().trim().max(8000).optional().nullable(),
  challenges: z.string().trim().max(10000).optional().nullable(),
  results: z.string().trim().max(10000).optional().nullable(),
  techTags: z.array(z.string().trim().min(1).max(40)).max(25),
  liveUrl: safeUrlSchema.optional().or(z.literal("")),
  githubUrl: safeUrlSchema.optional().or(z.literal("")),
  docsUrl: safeUrlSchema.optional().or(z.literal("")),
  coverImage: safeUrlSchema.optional().or(z.literal("")),
  startDate: z.string().trim().max(40).optional().nullable(),
  endDate: z.string().trim().max(40).optional().nullable(),
  featured: z.boolean().default(false),
  status: contentStatusSchema.default("PUBLISHED"),
  metrics: z.array(metricSchema).max(10).optional(),
  screenshots: z.array(screenshotSchema).max(12).optional(),
});

export type ProjectInput = z.input<typeof projectInputSchema>;

export async function getAdminProjects() {
  await requireAuth();
  const cutoff = getTrashCutoffDate();

  const [items, trashed] = await Promise.all([
    prisma.project.findMany({
      where: { deletedAt: null },
      include: {
        images: {
          where: { deletedAt: null },
          orderBy: { sortOrder: "asc" },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.project.findMany({
      where: { deletedAt: { not: null, gte: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
  ]);

  return { items, trashed };
}

export async function createProject(
  data: ProjectInput,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const parsed = projectInputSchema.parse(data);

  const agg = await prisma.project.aggregate({
    where: { deletedAt: null },
    _max: { sortOrder: true },
  });
  const nextOrder = (agg._max.sortOrder ?? -1) + 1;

  const project = await prisma.project.create({
    data: {
      title: parsed.title,
      slug: parsed.slug,
      summary: parsed.summary,
      longDescription: parsed.longDescription,
      role: parsed.role || null,
      problem: parsed.problem || null,
      approach: parsed.approach || null,
      architectureDiagram: parsed.architectureDiagram || null,
      challenges: parsed.challenges || null,
      results: parsed.results || null,
      techTags: parsed.techTags,
      liveUrl: parsed.liveUrl || null,
      githubUrl: parsed.githubUrl || null,
      docsUrl: parsed.docsUrl || null,
      coverImage: parsed.coverImage || null,
      startDate: parsed.startDate || null,
      endDate: parsed.endDate || null,
      featured: parsed.featured,
      status: parsed.status,
      sortOrder: nextOrder,
      metrics: parsed.metrics?.length
        ? (parsed.metrics as unknown as Prisma.InputJsonValue)
        : undefined,
      images: parsed.screenshots?.length
        ? {
            create: parsed.screenshots.map((img, idx) => ({
              url: img.url,
              alt: img.alt,
              caption: img.caption || null,
              sortOrder: idx,
              status: "PUBLISHED",
            })),
          }
        : undefined,
    },
    include: { images: true },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "CREATE_PROJECT",
    entityType: "Project",
    entityId: project.id,
    summary: `Created project "${project.title}" (${project.status})`,
  });

  invalidatePortfolioTags(
    [PORTFOLIO_TAGS.projects],
    ["/", "/projects", `/projects/${project.slug}`, "/sitemap.xml"],
  );
  return project;
}

export async function updateProject(
  id: string,
  data: Partial<ProjectInput>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const projectId = recordIdSchema.parse(id);
  const parsed = projectInputSchema.partial().parse(data);

  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    select: { slug: true },
  });

  const project = await prisma.$transaction(async (tx) => {
    if (parsed.screenshots !== undefined) {
      await tx.projectImage.deleteMany({ where: { projectId } });
    }

    return tx.project.update({
      where: { id: projectId },
      data: {
        ...(parsed.title !== undefined ? { title: parsed.title } : {}),
        ...(parsed.slug !== undefined ? { slug: parsed.slug } : {}),
        ...(parsed.summary !== undefined ? { summary: parsed.summary } : {}),
        ...(parsed.longDescription !== undefined
          ? { longDescription: parsed.longDescription }
          : {}),
        ...(parsed.role !== undefined ? { role: parsed.role || null } : {}),
        ...(parsed.problem !== undefined
          ? { problem: parsed.problem || null }
          : {}),
        ...(parsed.approach !== undefined
          ? { approach: parsed.approach || null }
          : {}),
        ...(parsed.architectureDiagram !== undefined
          ? { architectureDiagram: parsed.architectureDiagram || null }
          : {}),
        ...(parsed.challenges !== undefined
          ? { challenges: parsed.challenges || null }
          : {}),
        ...(parsed.results !== undefined
          ? { results: parsed.results || null }
          : {}),
        ...(parsed.techTags !== undefined ? { techTags: parsed.techTags } : {}),
        ...(parsed.liveUrl !== undefined
          ? { liveUrl: parsed.liveUrl || null }
          : {}),
        ...(parsed.githubUrl !== undefined
          ? { githubUrl: parsed.githubUrl || null }
          : {}),
        ...(parsed.docsUrl !== undefined
          ? { docsUrl: parsed.docsUrl || null }
          : {}),
        ...(parsed.coverImage !== undefined
          ? { coverImage: parsed.coverImage || null }
          : {}),
        ...(parsed.startDate !== undefined
          ? { startDate: parsed.startDate || null }
          : {}),
        ...(parsed.endDate !== undefined
          ? { endDate: parsed.endDate || null }
          : {}),
        ...(parsed.featured !== undefined ? { featured: parsed.featured } : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
        ...(parsed.metrics !== undefined
          ? {
              metrics: (parsed.metrics.length
                ? parsed.metrics
                : null) as unknown as Prisma.InputJsonValue,
            }
          : {}),
        ...(parsed.screenshots !== undefined
          ? {
              images: {
                create: parsed.screenshots.map((img, idx) => ({
                  url: img.url,
                  alt: img.alt,
                  caption: img.caption || null,
                  sortOrder: idx,
                  status: "PUBLISHED",
                })),
              },
            }
          : {}),
      },
      include: { images: { orderBy: { sortOrder: "asc" } } },
    });
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "UPDATE_PROJECT",
    entityType: "Project",
    entityId: project.id,
    summary: `Updated project "${project.title}" (${project.status})`,
  });

  const paths = ["/", "/projects", `/projects/${project.slug}`, "/sitemap.xml"];
  if (existing?.slug && existing.slug !== project.slug) {
    paths.push(`/projects/${existing.slug}`);
  }
  invalidatePortfolioTags([PORTFOLIO_TAGS.projects], paths);
  return project;
}

export async function reorderProjects(orderedIds: string[], csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const ids = z.array(recordIdSchema).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.project.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await recordAuditLog({
    actorId: session.sub,
    action: "REORDER_PROJECTS",
    entityType: "Project",
    summary: `Reordered ${ids.length} projects`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.projects], ["/", "/projects"]);
  return { success: true };
}

export async function softDeleteProject(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const project = await prisma.project.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "DELETE_PROJECT",
    entityType: "Project",
    entityId: project.id,
    summary: `Moved project "${project.title}" to trash`,
  });

  invalidatePortfolioTags(
    [PORTFOLIO_TAGS.projects],
    ["/", "/projects", `/projects/${project.slug}`, "/sitemap.xml"],
  );
  return { success: true };
}

export async function restoreProject(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const project = await prisma.project.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "RESTORE_PROJECT",
    entityType: "Project",
    entityId: project.id,
    summary: `Restored project "${project.title}" from trash`,
  });

  invalidatePortfolioTags(
    [PORTFOLIO_TAGS.projects],
    ["/", "/projects", `/projects/${project.slug}`, "/sitemap.xml"],
  );
  return project;
}
