import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  deleteFileFromStorage,
  uploadFileToStorage,
  validateUploadFile,
} from "@/lib/storage";
import { getTrashCutoffDate } from "@/lib/trash";
import { getEnv } from "@/lib/env";
import { recordIdSchema } from "@/lib/validation";
import {
  ServiceError,
  writeServiceAudit,
  type ServiceActor,
} from "@/lib/services/context";

export const mediaAltSchema = z
  .string()
  .trim()
  .min(2, "Alt text must be at least 2 characters.")
  .max(240, "Alt text must be 240 characters or fewer.");

export async function findMediaUsages(url: string): Promise<string[]> {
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

export async function listMediaForAdmin() {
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

export async function listPdfMediaForAdmin() {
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

function resolveUploadMimeType(declaredType: string, filename: string): string {
  const cleanType = declaredType.trim().toLowerCase();
  if (cleanType && cleanType !== "application/octet-stream") {
    return cleanType;
  }
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".avif")) return "image/avif";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return cleanType;
}

export async function uploadMediaAsset(
  input: { file: File; alt: string },
  actor: ServiceActor,
) {
  const alt = input.alt.trim();
  if (alt.length < 2 || alt.length > 240) {
    throw new ServiceError(
      "Descriptive alt text (2-240 characters) is required.",
      400,
    );
  }

  const arrayBuffer = await input.file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const resolvedMimeType = resolveUploadMimeType(
    input.file.type,
    input.file.name,
  );

  const check = validateUploadFile({
    mimeType: resolvedMimeType,
    sizeBytes: input.file.size,
    buffer,
  });
  if (!check.ok) {
    throw new ServiceError(check.error, 400);
  }

  const stored = await uploadFileToStorage({
    filename: input.file.name,
    mimeType: resolvedMimeType,
    buffer,
    extension: check.extension,
  });

  const media = await prisma.media.create({
    data: {
      filename: input.file.name.slice(0, 180),
      url: stored.url,
      mimeType: resolvedMimeType,
      sizeBytes: input.file.size,
      alt,
      provider: stored.provider,
      storageKey: stored.storageKey,
      status: "PUBLISHED",
    },
  });

  await writeServiceAudit(actor, {
    action: "UPLOAD_MEDIA",
    entityType: "Media",
    entityId: media.id,
    summary: `Uploaded "${media.filename}" (${stored.provider})`,
  });

  return media;
}

export async function updateMediaAltRecord(
  id: string,
  alt: string,
  actor: ServiceActor,
) {
  const mediaId = recordIdSchema.parse(id);
  const cleanAlt = mediaAltSchema.parse(alt);

  const media = await prisma.media.update({
    where: { id: mediaId },
    data: { alt: cleanAlt },
  });

  await writeServiceAudit(actor, {
    action: "UPDATE_MEDIA_ALT",
    entityType: "Media",
    entityId: media.id,
    summary: `Updated alt text for "${media.filename}"`,
  });

  return media;
}

export async function softDeleteMediaRecord(id: string, actor: ServiceActor) {
  const mediaId = recordIdSchema.parse(id);
  const media = await prisma.media.findUnique({ where: { id: mediaId } });
  if (!media) {
    throw new ServiceError("Media asset not found.", 404);
  }

  const usages = await findMediaUsages(media.url);
  if (usages.length > 0) {
    throw new ServiceError(
      `Cannot delete "${media.filename}" while in use by: ${usages.join(", ")}. Detach it first.`,
      400,
    );
  }

  await prisma.media.update({
    where: { id: mediaId },
    data: { deletedAt: new Date() },
  });

  await writeServiceAudit(actor, {
    action: "DELETE_MEDIA",
    entityType: "Media",
    entityId: media.id,
    summary: `Moved media asset "${media.filename}" to trash`,
  });

  return { success: true };
}

export async function restoreMediaRecord(id: string, actor: ServiceActor) {
  const media = await prisma.media.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await writeServiceAudit(actor, {
    action: "RESTORE_MEDIA",
    entityType: "Media",
    entityId: media.id,
    summary: `Restored media asset "${media.filename}" from trash`,
  });

  return media;
}

export async function purgeMediaAsset(id: string, actor: ServiceActor) {
  const mediaId = recordIdSchema.parse(id);
  const media = await prisma.media.findUnique({ where: { id: mediaId } });
  if (!media) {
    throw new ServiceError("Media asset not found.", 404);
  }

  const usages = await findMediaUsages(media.url);
  if (usages.length > 0) {
    throw new ServiceError(
      `Asset is still referenced by: ${usages.join(", ")}.`,
      400,
    );
  }

  await deleteFileFromStorage({
    provider: media.provider,
    storageKey: media.storageKey,
  });

  await prisma.media.delete({ where: { id: mediaId } });

  await writeServiceAudit(actor, {
    action: "PURGE_MEDIA",
    entityType: "Media",
    entityId: media.id,
    summary: `Permanently removed "${media.filename}" from ${media.provider} storage`,
  });

  return { success: true };
}
