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

export const experienceInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(140),
  organization: z.string().trim().min(1, "Organization is required.").max(140),
  type: z.string().trim().min(1, "Type is required.").max(60),
  startDate: z.string().trim().min(1, "Start date is required.").max(40),
  endDate: z.string().trim().max(40).optional().nullable(),
  description: z.string().trim().min(1, "Description is required.").max(4000),
  certificateRef: z.string().trim().max(120).optional().nullable(),
  certificateUrl: safeUrlSchema.nullable().optional().or(z.literal("")),
  status: contentStatusSchema.default("PUBLISHED"),
});

export async function listExperiencesForAdmin() {
  const cutoff = getTrashCutoffDate();

  const [items, trashed] = await Promise.all([
    prisma.experience.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.experience.findMany({
      where: { deletedAt: { not: null, gte: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
  ]);

  return { items, trashed };
}

export async function createExperienceRecord(
  data: z.input<typeof experienceInputSchema>,
  ctx: ServiceExecutionContext,
) {
  const parsed = experienceInputSchema.parse(data);

  const agg = await prisma.experience.aggregate({
    where: { deletedAt: null },
    _max: { sortOrder: true },
  });

  const item = await prisma.experience.create({
    data: {
      title: parsed.title,
      organization: parsed.organization,
      type: parsed.type,
      startDate: parsed.startDate,
      endDate: parsed.endDate || null,
      description: parsed.description,
      certificateRef: parsed.certificateRef || null,
      certificateUrl: parsed.certificateUrl || null,
      status: parsed.status,
      sortOrder: (agg._max.sortOrder ?? -1) + 1,
    },
  });

  await writeServiceAudit(ctx.actor, {
    action: "CREATE_EXPERIENCE",
    entityType: "Experience",
    entityId: item.id,
    summary: `Added experience "${item.title}" at ${item.organization}`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return item;
}

export async function updateExperienceRecord(
  id: string,
  data: Partial<z.input<typeof experienceInputSchema>>,
  ctx: ServiceExecutionContext,
) {
  const experienceId = recordIdSchema.parse(id);
  const parsed = experienceInputSchema.partial().parse(data);

  const item = await prisma.experience.update({
    where: { id: experienceId },
    data: {
      ...(parsed.title !== undefined ? { title: parsed.title } : {}),
      ...(parsed.organization !== undefined
        ? { organization: parsed.organization }
        : {}),
      ...(parsed.type !== undefined ? { type: parsed.type } : {}),
      ...(parsed.startDate !== undefined
        ? { startDate: parsed.startDate }
        : {}),
      ...(parsed.endDate !== undefined
        ? { endDate: parsed.endDate || null }
        : {}),
      ...(parsed.description !== undefined
        ? { description: parsed.description }
        : {}),
      ...(parsed.certificateRef !== undefined
        ? { certificateRef: parsed.certificateRef || null }
        : {}),
      ...(parsed.certificateUrl !== undefined
        ? { certificateUrl: parsed.certificateUrl || null }
        : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
    },
  });

  await writeServiceAudit(ctx.actor, {
    action: "UPDATE_EXPERIENCE",
    entityType: "Experience",
    entityId: item.id,
    summary: `Updated experience "${item.title}" (${item.status})`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return item;
}

export async function reorderExperienceRecords(
  orderedIds: string[],
  ctx: ServiceExecutionContext,
) {
  const ids = z.array(recordIdSchema).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.experience.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await writeServiceAudit(ctx.actor, {
    action: "REORDER_EXPERIENCES",
    entityType: "Experience",
    summary: `Reordered ${ids.length} experience entries`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return { success: true };
}

export async function softDeleteExperienceRecord(
  id: string,
  ctx: ServiceExecutionContext,
) {
  const item = await prisma.experience.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await writeServiceAudit(ctx.actor, {
    action: "DELETE_EXPERIENCE",
    entityType: "Experience",
    entityId: item.id,
    summary: `Moved experience "${item.title}" to trash`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return { success: true };
}

export async function restoreExperienceRecord(
  id: string,
  ctx: ServiceExecutionContext,
) {
  const item = await prisma.experience.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await writeServiceAudit(ctx.actor, {
    action: "RESTORE_EXPERIENCE",
    entityType: "Experience",
    entityId: item.id,
    summary: `Restored experience "${item.title}" from trash`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return item;
}
