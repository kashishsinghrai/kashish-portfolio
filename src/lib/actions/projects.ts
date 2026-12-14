"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";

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
  description: z.string().trim().min(1).max(5000),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  demoUrl: safeUrlSchema,
  sourceUrl: safeUrlSchema,
  articleUrl: safeUrlSchema,
  imageUrl: safeUrlSchema,
  year: z.string().trim().min(4).max(20),
  featured: z.boolean(),
});

export async function getProjects() {
  return prisma.project.findMany({
    orderBy: { createdAt: "desc" },
  });
}

export async function createProject(data: z.input<typeof projectSchema>) {
  await requireAuth();
  const parsed = projectSchema.parse(data);

  const project = await prisma.project.create({
    data: {
      title: parsed.title,
      description: parsed.description,
      tags: parsed.tags,
      demoUrl: parsed.demoUrl || null,
      sourceUrl: parsed.sourceUrl || null,
      articleUrl: parsed.articleUrl || null,
      imageUrl: parsed.imageUrl || null,
      year: parsed.year,
      featured: parsed.featured,
    },
  });

  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/admin");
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
      ...(parsed.description !== undefined
        ? { description: parsed.description }
        : {}),
      ...(parsed.tags !== undefined ? { tags: parsed.tags } : {}),
      ...(parsed.demoUrl !== undefined
        ? { demoUrl: parsed.demoUrl || null }
        : {}),
      ...(parsed.sourceUrl !== undefined
        ? { sourceUrl: parsed.sourceUrl || null }
        : {}),
      ...(parsed.articleUrl !== undefined
        ? { articleUrl: parsed.articleUrl || null }
        : {}),
      ...(parsed.imageUrl !== undefined
        ? { imageUrl: parsed.imageUrl || null }
        : {}),
      ...(parsed.year !== undefined ? { year: parsed.year } : {}),
      ...(parsed.featured !== undefined ? { featured: parsed.featured } : {}),
    },
  });

  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/admin");
  return project;
}

export async function deleteProject(id: string) {
  await requireAuth();
  await prisma.project.delete({
    where: { id: z.string().uuid().parse(id) },
  });

  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/admin");
  return { success: true };
}
