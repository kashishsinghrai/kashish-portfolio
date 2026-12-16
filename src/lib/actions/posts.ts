"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { invalidatePortfolioTags, PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { getTrashCutoffDate } from "@/lib/trash";
import { toSlug } from "@/lib/slugify";
import {
  contentStatusSchema,
  recordIdSchema,
  safeUrlSchema,
  slugSchema,
} from "@/lib/validation";

const postInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(160),
  slug: slugSchema,
  summary: z.string().trim().max(500).optional().nullable(),
  content: z.string().trim().min(1, "Content is required.").max(60000),
  coverImage: safeUrlSchema.optional().or(z.literal("")),
  readTime: z.number().int().min(1).max(120).optional(),
  seoTitle: z.string().trim().max(120).optional().nullable(),
  seoDescription: z.string().trim().max(300).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  status: contentStatusSchema.default("DRAFT"),
});

function estimateReadTimeMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

async function upsertTagConnects(tagNames: string[]) {
  const seen = new Set<string>();
  const connects: Array<{ id: string }> = [];

  for (const raw of tagNames) {
    const cleanName = raw.trim();
    const slug = toSlug(cleanName);
    if (!cleanName || !slug || seen.has(slug)) continue;
    seen.add(slug);

    const tag = await prisma.tag.upsert({
      where: { slug },
      update: { name: cleanName, deletedAt: null, status: "PUBLISHED" },
      create: { name: cleanName, slug, status: "PUBLISHED" },
      select: { id: true },
    });
    connects.push({ id: tag.id });
  }

  return connects;
}

export async function getAdminPosts() {
  await requireAuth();
  const cutoff = getTrashCutoffDate();

  const [items, trashed] = await Promise.all([
    prisma.post.findMany({
      where: { deletedAt: null },
      include: { tags: { where: { deletedAt: null } } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.post.findMany({
      where: { deletedAt: { not: null, gte: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
  ]);

  return { items, trashed };
}

export async function createPost(
  data: z.input<typeof postInputSchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const parsed = postInputSchema.parse(data);

  const agg = await prisma.post.aggregate({
    where: { deletedAt: null },
    _max: { sortOrder: true },
  });

  const tagConnects = await upsertTagConnects(parsed.tags);
  const readTime = parsed.readTime ?? estimateReadTimeMinutes(parsed.content);

  const post = await prisma.post.create({
    data: {
      title: parsed.title,
      slug: parsed.slug,
      summary: parsed.summary || null,
      content: parsed.content,
      coverImage: parsed.coverImage || null,
      readTime,
      seoTitle: parsed.seoTitle || null,
      seoDescription: parsed.seoDescription || null,
      publishedAt: parsed.status === "PUBLISHED" ? new Date() : null,
      status: parsed.status,
      sortOrder: (agg._max.sortOrder ?? -1) + 1,
      tags: tagConnects.length ? { connect: tagConnects } : undefined,
    },
    include: { tags: true },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "CREATE_POST",
    entityType: "Post",
    entityId: post.id,
    summary: `Created post "${post.title}" (${post.status})`,
  });

  invalidatePortfolioTags(
    [PORTFOLIO_TAGS.posts],
    ["/", "/blog", `/blog/${post.slug}`, "/sitemap.xml"],
  );
  return post;
}

export async function updatePost(
  id: string,
  data: Partial<z.input<typeof postInputSchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const postId = recordIdSchema.parse(id);
  const parsed = postInputSchema.partial().parse(data);

  const existing = await prisma.post.findUnique({
    where: { id: postId },
    select: { slug: true, publishedAt: true, content: true },
  });
  if (!existing) {
    throw new Error("Post not found.");
  }

  const tagConnects =
    parsed.tags !== undefined ? await upsertTagConnects(parsed.tags) : undefined;
  const readTime =
    parsed.readTime !== undefined
      ? parsed.readTime
      : parsed.content !== undefined
        ? estimateReadTimeMinutes(parsed.content)
        : undefined;

  const shouldSetPublishedAt =
    parsed.status === "PUBLISHED" && !existing.publishedAt;

  const post = await prisma.post.update({
    where: { id: postId },
    data: {
      ...(parsed.title !== undefined ? { title: parsed.title } : {}),
      ...(parsed.slug !== undefined ? { slug: parsed.slug } : {}),
      ...(parsed.summary !== undefined ? { summary: parsed.summary || null } : {}),
      ...(parsed.content !== undefined ? { content: parsed.content } : {}),
      ...(parsed.coverImage !== undefined
        ? { coverImage: parsed.coverImage || null }
        : {}),
      ...(readTime !== undefined ? { readTime } : {}),
      ...(parsed.seoTitle !== undefined
        ? { seoTitle: parsed.seoTitle || null }
        : {}),
      ...(parsed.seoDescription !== undefined
        ? { seoDescription: parsed.seoDescription || null }
        : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
      ...(shouldSetPublishedAt ? { publishedAt: new Date() } : {}),
      ...(tagConnects !== undefined ? { tags: { set: tagConnects } } : {}),
    },
    include: { tags: true },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "UPDATE_POST",
    entityType: "Post",
    entityId: post.id,
    summary: `Updated post "${post.title}" (${post.status})`,
  });

  const paths = ["/", "/blog", `/blog/${post.slug}`, "/sitemap.xml"];
  if (existing.slug !== post.slug) {
    paths.push(`/blog/${existing.slug}`);
  }
  invalidatePortfolioTags([PORTFOLIO_TAGS.posts], paths);
  return post;
}

export async function reorderPosts(orderedIds: string[], csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const ids = z.array(recordIdSchema).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.post.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await recordAuditLog({
    actorId: session.sub,
    action: "REORDER_POSTS",
    entityType: "Post",
    summary: `Reordered ${ids.length} posts`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.posts], ["/", "/blog"]);
  return { success: true };
}

export async function softDeletePost(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const post = await prisma.post.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "DELETE_POST",
    entityType: "Post",
    entityId: post.id,
    summary: `Moved post "${post.title}" to trash`,
  });

  invalidatePortfolioTags(
    [PORTFOLIO_TAGS.posts],
    ["/", "/blog", `/blog/${post.slug}`, "/sitemap.xml"],
  );
  return { success: true };
}

export async function restorePost(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const post = await prisma.post.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "RESTORE_POST",
    entityType: "Post",
    entityId: post.id,
    summary: `Restored post "${post.title}" from trash`,
  });

  invalidatePortfolioTags(
    [PORTFOLIO_TAGS.posts],
    ["/", "/blog", `/blog/${post.slug}`, "/sitemap.xml"],
  );
  return post;
}
