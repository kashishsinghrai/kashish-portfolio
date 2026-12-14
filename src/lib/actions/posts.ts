"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { invalidatePortfolioTags, PORTFOLIO_TAGS } from "@/lib/cache-tags";

const postSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(/^[a-z0-9-]+$/),
  summary: z.string().trim().max(500).optional().nullable(),
  content: z.string().trim().min(1),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  readTime: z.number().int().min(1).max(120),
});

export async function getPosts(includeUnpublished = false) {
  if (includeUnpublished) {
    await requireAuth();
  }
  return prisma.post.findMany({
    where: {
      deletedAt: null,
      ...(includeUnpublished ? {} : { status: "PUBLISHED" }),
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
}

export async function createPost(data: z.input<typeof postSchema>) {
  await requireAuth();
  const parsed = postSchema.parse(data);

  const post = await prisma.post.create({
    data: {
      title: parsed.title,
      slug: parsed.slug,
      summary: parsed.summary || null,
      content: parsed.content,
      status: parsed.status,
      readTime: parsed.readTime,
      publishedAt: parsed.status === "PUBLISHED" ? new Date() : null,
    },
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.posts], ["/", "/blog", `/blog/${post.slug}`]);
  return post;
}

export async function updatePost(
  id: string,
  data: Partial<z.input<typeof postSchema>>,
) {
  await requireAuth();
  const parsed = postSchema.partial().parse(data);

  const post = await prisma.post.update({
    where: { id: z.string().uuid().parse(id) },
    data: {
      ...parsed,
      ...(parsed.status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
    },
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.posts], ["/", "/blog", `/blog/${post.slug}`]);
  return post;
}

export async function deletePost(id: string) {
  await requireAuth();
  const post = await prisma.post.update({
    where: { id: z.string().uuid().parse(id) },
    data: { deletedAt: new Date() },
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.posts], ["/", "/blog", `/blog/${post.slug}`]);
  return { success: true };
}
