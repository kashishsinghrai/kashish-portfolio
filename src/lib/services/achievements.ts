import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { getTrashCutoffDate } from "@/lib/trash";
import { contentStatusSchema, recordIdSchema, safeUrlSchema } from "@/lib/validation";
import {
  writeServiceAudit,
  type ServiceExecutionContext,
} from "@/lib/services/context";

export const achievementInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(140),
  issuer: z.string().trim().min(1, "Issuer is required.").max(140),
  year: z.string().trim().min(1, "Year is required.").max(20),
  description: z.string().trim().max(2000).optional().nullable(),
  url: safeUrlSchema.nullable().optional().or(z.literal("")),
  status: contentStatusSchema.default("DRAFT"),
});

export async function listAchievementsForAdmin() {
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

export async function createAchievementRecord(
  data: z.input<typeof achievementInputSchema>,
  ctx: ServiceExecutionContext,
) {
  const parsed = achievementInputSchema.parse(data);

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

  await writeServiceAudit(ctx.actor, {
    action: "CREATE_ACHIEVEMENT",
    entityType: "Achievement",
    entityId: item.id,
    summary: `Added achievement "${item.title}" (${item.status})`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return item;
}

export async function updateAchievementRecord(
  id: string,
  data: Partial<z.input<typeof achievementInputSchema>>,
  ctx: ServiceExecutionContext,
) {
  const achievementId = recordIdSchema.parse(id);
  const parsed = achievementInputSchema.partial().parse(data);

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

  await writeServiceAudit(ctx.actor, {
    action: "UPDATE_ACHIEVEMENT",
    entityType: "Achievement",
    entityId: item.id,
    summary: `Updated achievement "${item.title}" (${item.status})`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return item;
}

export async function reorderAchievementRecords(
  orderedIds: string[],
  ctx: ServiceExecutionContext,
) {
  const ids = z.array(recordIdSchema).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.achievement.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await writeServiceAudit(ctx.actor, {
    action: "REORDER_ACHIEVEMENTS",
    entityType: "Achievement",
    summary: `Reordered ${ids.length} achievements`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return { success: true };
}

export async function softDeleteAchievementRecord(
  id: string,
  ctx: ServiceExecutionContext,
) {
  const item = await prisma.achievement.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await writeServiceAudit(ctx.actor, {
    action: "DELETE_ACHIEVEMENT",
    entityType: "Achievement",
    entityId: item.id,
    summary: `Moved achievement "${item.title}" to trash`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return { success: true };
}

export async function restoreAchievementRecord(
  id: string,
  ctx: ServiceExecutionContext,
) {
  const item = await prisma.achievement.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await writeServiceAudit(ctx.actor, {
    action: "RESTORE_ACHIEVEMENT",
    entityType: "Achievement",
    entityId: item.id,
    summary: `Restored achievement "${item.title}" from trash`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.achievements], ["/", "/about"]);
  return item;
}
