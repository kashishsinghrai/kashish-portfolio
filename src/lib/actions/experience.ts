"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { invalidatePortfolioTags, PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { getTrashCutoffDate } from "@/lib/trash";
import { contentStatusSchema, recordIdSchema, safeUrlSchema } from "@/lib/validation";

const experienceSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(140),
  organization: z.string().trim().min(1, "Organization is required.").max(140),
  type: z.string().trim().min(1, "Type is required.").max(60),
  startDate: z.string().trim().min(1, "Start date is required.").max(40),
  endDate: z.string().trim().max(40).optional().nullable(),
  description: z.string().trim().min(1, "Description is required.").max(4000),
  certificateRef: z.string().trim().max(120).optional().nullable(),
  certificateUrl: safeUrlSchema.optional().or(z.literal("")),
  status: contentStatusSchema.default("PUBLISHED"),
});

export async function getAdminExperiences() {
  await requireAuth();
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

export async function createExperience(
  data: z.input<typeof experienceSchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const parsed = experienceSchema.parse(data);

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

  await recordAuditLog({
    actorId: session.sub,
    action: "CREATE_EXPERIENCE",
    entityType: "Experience",
    entityId: item.id,
    summary: `Added experience "${item.title}" at ${item.organization}`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return item;
}

export async function updateExperience(
  id: string,
  data: Partial<z.input<typeof experienceSchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const experienceId = recordIdSchema.parse(id);
  const parsed = experienceSchema.partial().parse(data);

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

  await recordAuditLog({
    actorId: session.sub,
    action: "UPDATE_EXPERIENCE",
    entityType: "Experience",
    entityId: item.id,
    summary: `Updated experience "${item.title}" (${item.status})`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return item;
}

export async function reorderExperiences(
  orderedIds: string[],
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const ids = z.array(recordIdSchema).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.experience.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await recordAuditLog({
    actorId: session.sub,
    action: "REORDER_EXPERIENCES",
    entityType: "Experience",
    summary: `Reordered ${ids.length} experience entries`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return { success: true };
}

export async function softDeleteExperience(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const item = await prisma.experience.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "DELETE_EXPERIENCE",
    entityType: "Experience",
    entityId: item.id,
    summary: `Moved experience "${item.title}" to trash`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return { success: true };
}

export async function restoreExperience(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const item = await prisma.experience.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "RESTORE_EXPERIENCE",
    entityType: "Experience",
    entityId: item.id,
    summary: `Restored experience "${item.title}" from trash`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.experiences], ["/", "/about"]);
  return item;
}
