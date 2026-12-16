"use server";

import { z } from "zod";
import { requireAuth } from "@/lib/session";
import { toWebContext } from "@/lib/services/web-context";
import {
  createPostRecord,
  listPostsForAdmin,
  postInputSchema,
  reorderPostRecords,
  restorePostRecord,
  softDeletePostRecord,
  updatePostRecord,
} from "@/lib/services/posts";

export async function getAdminPosts() {
  await requireAuth();
  return listPostsForAdmin();
}

export async function createPost(
  data: z.input<typeof postInputSchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return createPostRecord(data, toWebContext(session));
}

export async function updatePost(
  id: string,
  data: Partial<z.input<typeof postInputSchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return updatePostRecord(id, data, toWebContext(session));
}

export async function reorderPosts(orderedIds: string[], csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return reorderPostRecords(orderedIds, toWebContext(session));
}

export async function softDeletePost(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return softDeletePostRecord(id, toWebContext(session));
}

export async function restorePost(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return restorePostRecord(id, toWebContext(session));
}
