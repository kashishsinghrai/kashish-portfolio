"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { deleteFileFromStorage } from "@/lib/storage";
import { getTrashCutoffDate } from "@/lib/trash";
import { getEnv } from "@/lib/env";
import { recordIdSchema } from "@/lib/validation";

async function findMediaUsages(url: string): Promise<string[]> {
  const usages: string[] = [];

  const [setting, projects, projectImages, posts] = await Promise.all([
    prisma.setting.findUnique({
      where: { id: "default" },
      select: { avatarUrl: true, resumeUrl: true },
    }),
    prisma.project.findMany({
      where: { deletedAt: null, coverImage: url },
      select: { title: true },
    }),
    prisma.projectImage.findMany({
      where: { deletedAt: null, url },
      include: { project: { select: { title: true } } },
    }),
    prisma.post.findMany({
      where: { deletedAt: null, coverImage: url },
      select: { title: true },
    }),
  ]);

  if (setting?.avatarUrl === url) usages.push("Settings: Profile Avatar");
  if (setting?.resumeUrl === url) usages.push("Settings: Resume PDF");
  for (const p of projects) usages.push(`Project cover: ${p.title}`);
  for (const img of projectImages) {
    usages.push(`Project screenshot: ${img.project.title}`);
  }
  for (const post of posts) usages.push(`Blog post cover: ${post.title}`);

  return usages;
}

export async function getAdminMedia() {
  await requireAuth();
  const env = getEnv();
  const cutoff = getTrashCutoffDate();

  const [items, trashed] = await Promise.all([
    prisma.media.findMany({
      where: { deletedAt: null },
      orderBy: [{ createdAt: "desc" }],
    }),
    prisma.media.findMany({
      where: { deletedAt: { not: null, gte: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
  ]);

  const itemsWithUsage = await Promise.all(
    items.map(async (item) => ({
      ...item,
      usedIn: await findMediaUsages(item.url),
    })),
  );

  return {
    items: itemsWithUsage,
    trashed,
    provider: env.STORAGE_PROVIDER,
  };
}

export interface ResumeMediaOption {
  id: string;
  filename: string;
  url: string;
  sizeBytes: number;
  provider: string;
  createdAt: string;
}

export async function getAdminPdfMedia(): Promise<ResumeMediaOption[]> {
  await requireAuth();
  const rows = await prisma.media.findMany({
    where: { deletedAt: null, mimeType: "application/pdf" },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      filename: true,
      url: true,
      sizeBytes: true,
      provider: true,
      createdAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    filename: row.filename,
    url: row.url,
    sizeBytes: row.sizeBytes,
    provider: row.provider,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function updateMediaAltAction(
  id: string,
  alt: string,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const mediaId = recordIdSchema.parse(id);
  const cleanAlt = z
    .string()
    .trim()
    .min(2, "Alt text must be at least 2 characters.")
    .max(240)
    .parse(alt);

  const media = await prisma.media.update({
    where: { id: mediaId },
    data: { alt: cleanAlt },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "UPDATE_MEDIA_ALT",
    entityType: "Media",
    entityId: media.id,
    summary: `Updated alt text for "${media.filename}"`,
  });

  return media;
}

export async function softDeleteMedia(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const mediaId = recordIdSchema.parse(id);
  const media = await prisma.media.findUnique({ where: { id: mediaId } });
  if (!media) {
    throw new Error("Media asset not found.");
  }

  const usages = await findMediaUsages(media.url);
  if (usages.length > 0) {
    throw new Error(
      `Cannot delete "${media.filename}" while in use by: ${usages.join(", ")}. Detach it first.`,
    );
  }

  await prisma.media.update({
    where: { id: mediaId },
    data: { deletedAt: new Date() },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "DELETE_MEDIA",
    entityType: "Media",
    entityId: media.id,
    summary: `Moved media asset "${media.filename}" to trash`,
  });

  return { success: true };
}

export async function restoreMedia(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const media = await prisma.media.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "RESTORE_MEDIA",
    entityType: "Media",
    entityId: media.id,
    summary: `Restored media asset "${media.filename}" from trash`,
  });

  return media;
}

export async function purgeMediaForever(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const mediaId = recordIdSchema.parse(id);
  const media = await prisma.media.findUnique({ where: { id: mediaId } });
  if (!media) {
    throw new Error("Media asset not found.");
  }

  const usages = await findMediaUsages(media.url);
  if (usages.length > 0) {
    throw new Error(
      `Asset is still referenced by: ${usages.join(", ")}.`,
    );
  }

  await deleteFileFromStorage({
    provider: media.provider,
    storageKey: media.storageKey,
  });

  await prisma.media.delete({ where: { id: mediaId } });

  await recordAuditLog({
    actorId: session.sub,
    action: "PURGE_MEDIA",
    entityType: "Media",
    entityId: media.id,
    summary: `Permanently removed "${media.filename}" from ${media.provider} storage`,
  });

  return { success: true };
}
