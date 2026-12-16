"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { invalidatePortfolioTags, PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { getTrashCutoffDate } from "@/lib/trash";
import { contentStatusSchema, recordIdSchema, safeUrlSchema } from "@/lib/validation";

const achievementSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(140),
  issuer: z.string().trim().min(1, "Issuer is required.").max(140),
  year: z.string().trim().min(1, "Year is required.").max(20),
  description: z.string().trim().max(2000).optional().nullable(),
  url: safeUrlSchema.optional().or(z.literal("")),
  status: contentStatusSchema.default("DRAFT"),
});

export async function getAdminAchievements() {
  await requireAuth();
  const cutoff = getTrashCutoffDate();

  const [items, trashed] = await Promise.all([
    prisma.achievement.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.achievement.findMany({
      where: { deletedAt: { not: null, gte: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
  ]);

  return { items, trashed };
}

export async function createAchievement(
  data: z.input<typeof achievementSchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const parsed = achievementSchema.parse(data);

  const agg = await prisma.achievement.aggregate({
    where: { deletedAt: null },
    _max: { sortOrder: true },
  });

  const item = await prisma.achievement.create({
    data: {
      title: parsed.title,
      issuer: parsed.issuer,
      year: parsed.year,
      description: parsed.description || null,
      url: parsed.url || null,
      status: parsed.status,
      sortOrder: (agg._max.sortOrder ?? -1) + 1,
    },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "CREATE_ACHIEVEMENT",
    entityType: "Achievement",
    entityId: item.id,
    summary: `Added achievement "${item.title}" (${item.status})`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return item;
}

export async function updateAchievement(
  id: string,
  data: Partial<z.input<typeof achievementSchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const achievementId = recordIdSchema.parse(id);
  const parsed = achievementSchema.partial().parse(data);

  const item = await prisma.achievement.update({
    where: { id: achievementId },
    data: {
      ...(parsed.title !== undefined ? { title: parsed.title } : {}),
      ...(parsed.issuer !== undefined ? { issuer: parsed.issuer } : {}),
      ...(parsed.year !== undefined ? { year: parsed.year } : {}),
      ...(parsed.description !== undefined
        ? { description: parsed.description || null }
        : {}),
      ...(parsed.url !== undefined ? { url: parsed.url || null } : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
    },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "UPDATE_ACHIEVEMENT",
    entityType: "Achievement",
    entityId: item.id,
    summary: `Updated achievement "${item.title}" (${item.status})`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return item;
}

export async function reorderAchievements(
  orderedIds: string[],
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const ids = z.array(recordIdSchema).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.achievement.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await recordAuditLog({
    actorId: session.sub,
    action: "REORDER_ACHIEVEMENTS",
    entityType: "Achievement",
    summary: `Reordered ${ids.length} achievements`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return { success: true };
}

export async function softDeleteAchievement(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const item = await prisma.achievement.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "DELETE_ACHIEVEMENT",
    entityType: "Achievement",
    entityId: item.id,
    summary: `Moved achievement "${item.title}" to trash`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return { success: true };
}

export async function restoreAchievement(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const item = await prisma.achievement.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "RESTORE_ACHIEVEMENT",
    entityType: "Achievement",
    entityId: item.id,
    summary: `Restored achievement "${item.title}" from trash`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return item;
}
