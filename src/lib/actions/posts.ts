"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";

const postSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(/^[a-z0-9-]+$/),
  content: z.string().trim().min(1),
  published: z.boolean(),
  readTime: z.number().int().min(1).max(120),
});

export async function getPosts(includeUnpublished = false) {
  if (includeUnpublished) {
    await requireAuth();
  }
  return prisma.blogPost.findMany({
    where: includeUnpublished ? undefined : { published: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function createPost(data: z.input<typeof postSchema>) {
  await requireAuth();
  const parsed = postSchema.parse(data);

  const post = await prisma.blogPost.create({
    data: parsed,
  });

  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath(`/blog/${post.slug}`);
  revalidatePath("/admin");
  return post;
}

export async function updatePost(
  id: string,
  data: Partial<z.input<typeof postSchema>>,
) {
  await requireAuth();
  const parsed = postSchema.partial().parse(data);

  const post = await prisma.blogPost.update({
    where: { id: z.string().uuid().parse(id) },
    data: parsed,
  });

  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath(`/blog/${post.slug}`);
  revalidatePath("/admin");
  return post;
}

export async function deletePost(id: string) {
  await requireAuth();
  const post = await prisma.blogPost.delete({
    where: { id: z.string().uuid().parse(id) },
  });

  revalidatePath("/");
  revalidatePath("/blog");
  revalidatePath(`/blog/${post.slug}`);
  revalidatePath("/admin");
  return { success: true };
}
