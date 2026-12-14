"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { invalidatePortfolioTags, PORTFOLIO_TAGS } from "@/lib/cache-tags";

const safeUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((u) => /^https?:\/\//i.test(u) || u.startsWith("/"), {
    message: "URL must use http(s) or a relative path.",
  })
  .optional()
  .or(z.literal(""));

const projectSchema = z.object({
  title: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(140)
    .regex(/^[a-z0-9-]+$/),
  summary: z.string().trim().min(1).max(500),
  longDescription: z.string().trim().min(1).max(20000),
  techTags: z.array(z.string().trim().min(1).max(40)).max(20),
  liveUrl: safeUrlSchema,
  githubUrl: safeUrlSchema,
  docsUrl: safeUrlSchema,
  coverImage: safeUrlSchema,
  startDate: z.string().trim().max(40).optional().nullable(),
  endDate: z.string().trim().max(40).optional().nullable(),
  featured: z.boolean(),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
});

export async function getProjects() {
  await requireAuth();
  return prisma.project.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
}

export async function createProject(data: z.input<typeof projectSchema>) {
  await requireAuth();
  const parsed = projectSchema.parse(data);

  const project = await prisma.project.create({
    data: {
      title: parsed.title,
      slug: parsed.slug,
      summary: parsed.summary,
      longDescription: parsed.longDescription,
      techTags: parsed.techTags,
      liveUrl: parsed.liveUrl || null,
      githubUrl: parsed.githubUrl || null,
      docsUrl: parsed.docsUrl || null,
      coverImage: parsed.coverImage || null,
      startDate: parsed.startDate || null,
      endDate: parsed.endDate || null,
      featured: parsed.featured,
      status: parsed.status,
    },
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.projects], ["/", "/projects", `/projects/${project.slug}`]);
  return project;
}

export async function updateProject(
  id: string,
  data: Partial<z.input<typeof projectSchema>>,
) {
  await requireAuth();
  const parsed = projectSchema.partial().parse(data);

  const project = await prisma.project.update({
    where: { id: z.string().uuid().parse(id) },
    data: {
      ...(parsed.title !== undefined ? { title: parsed.title } : {}),
      ...(parsed.slug !== undefined ? { slug: parsed.slug } : {}),
      ...(parsed.summary !== undefined ? { summary: parsed.summary } : {}),
      ...(parsed.longDescription !== undefined
        ? { longDescription: parsed.longDescription }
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
    },
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.projects], ["/", "/projects", `/projects/${project.slug}`]);
  return project;
}

export async function deleteProject(id: string) {
  await requireAuth();
  const project = await prisma.project.update({
    where: { id: z.string().uuid().parse(id) },
    data: { deletedAt: new Date() },
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.projects], ["/", "/projects", `/projects/${project.slug}`]);
  return { success: true };
}
