import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { getTrashCutoffDate } from "@/lib/trash";
import {
  contentStatusSchema,
  recordIdSchema,
  skillLevelSchema,
  slugSchema,
} from "@/lib/validation";
import {
  writeServiceAudit,
  type ServiceExecutionContext,
} from "@/lib/services/context";

export const skillCategoryInputSchema = z.object({
  name: z.string().trim().min(1, "Category name is required.").max(60),
  slug: slugSchema,
  status: contentStatusSchema.default("PUBLISHED"),
});

export const skillInputSchema = z.object({
  categoryId: recordIdSchema,
  name: z.string().trim().min(1, "Skill name is required.").max(60),
  level: skillLevelSchema.default("CORE"),
  icon: z.string().trim().max(40).optional().nullable(),
  status: contentStatusSchema.default("PUBLISHED"),
});

export async function listSkillsForAdmin() {
  const cutoff = getTrashCutoffDate();

  const [categories, trashedCategories, trashedSkills] = await Promise.all([
    prisma.skillCategory.findMany({
      where: { deletedAt: null },
      include: {
        skills: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.skillCategory.findMany({
      where: { deletedAt: { not: null, gte: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
    prisma.skill.findMany({
      where: { deletedAt: { not: null, gte: cutoff } },
      include: { category: { select: { name: true } } },
      orderBy: { deletedAt: "desc" },
    }),
  ]);

  return { categories, trashedCategories, trashedSkills };
}

export async function createSkillCategoryRecord(
  data: z.input<typeof skillCategoryInputSchema>,
  ctx: ServiceExecutionContext,
) {
  const parsed = skillCategoryInputSchema.parse(data);

  const agg = await prisma.skillCategory.aggregate({
    where: { deletedAt: null },
    _max: { sortOrder: true },
  });

  const category = await prisma.skillCategory.create({
    data: {
      name: parsed.name,
      slug: parsed.slug,
      status: parsed.status,
      sortOrder: (agg._max.sortOrder ?? -1) + 1,
    },
  });

  await writeServiceAudit(ctx.actor, {
    action: "CREATE_SKILL_CATEGORY",
    entityType: "SkillCategory",
    entityId: category.id,
    summary: `Created skill category "${category.name}"`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return category;
}

export async function updateSkillCategoryRecord(
  id: string,
  data: Partial<z.input<typeof skillCategoryInputSchema>>,
  ctx: ServiceExecutionContext,
) {
  const categoryId = recordIdSchema.parse(id);
  const parsed = skillCategoryInputSchema.partial().parse(data);

  const category = await prisma.skillCategory.update({
    where: { id: categoryId },
    data: {
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.slug !== undefined ? { slug: parsed.slug } : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
    },
  });

  await writeServiceAudit(ctx.actor, {
    action: "UPDATE_SKILL_CATEGORY",
    entityType: "SkillCategory",
    entityId: category.id,
    summary: `Updated skill category "${category.name}"`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return category;
}

export async function reorderSkillCategoryRecords(
  orderedIds: string[],
  ctx: ServiceExecutionContext,
) {
  const ids = z.array(recordIdSchema).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.skillCategory.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await writeServiceAudit(ctx.actor, {
    action: "REORDER_SKILL_CATEGORIES",
    entityType: "SkillCategory",
    summary: `Reordered ${ids.length} skill categories`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return { success: true };
}

export async function softDeleteSkillCategoryRecord(
  id: string,
  ctx: ServiceExecutionContext,
) {
  const category = await prisma.skillCategory.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await writeServiceAudit(ctx.actor, {
    action: "DELETE_SKILL_CATEGORY",
    entityType: "SkillCategory",
    entityId: category.id,
    summary: `Moved skill category "${category.name}" to trash`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return { success: true };
}

export async function restoreSkillCategoryRecord(
  id: string,
  ctx: ServiceExecutionContext,
) {
  const category = await prisma.skillCategory.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await writeServiceAudit(ctx.actor, {
    action: "RESTORE_SKILL_CATEGORY",
    entityType: "SkillCategory",
    entityId: category.id,
    summary: `Restored skill category "${category.name}" from trash`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return category;
}

export async function createSkillRecord(
  data: z.input<typeof skillInputSchema>,
  ctx: ServiceExecutionContext,
) {
  const parsed = skillInputSchema.parse(data);

  const agg = await prisma.skill.aggregate({
    where: { categoryId: parsed.categoryId, deletedAt: null },
    _max: { sortOrder: true },
  });

  const skill = await prisma.skill.create({
    data: {
      categoryId: parsed.categoryId,
      name: parsed.name,
      level: parsed.level,
      icon: parsed.icon || null,
      status: parsed.status,
      sortOrder: (agg._max.sortOrder ?? -1) + 1,
    },
  });

  await writeServiceAudit(ctx.actor, {
    action: "CREATE_SKILL",
    entityType: "Skill",
    entityId: skill.id,
    summary: `Added skill "${skill.name}" (${skill.level})`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return skill;
}

export async function updateSkillRecord(
  id: string,
  data: Partial<z.input<typeof skillInputSchema>>,
  ctx: ServiceExecutionContext,
) {
  const skillId = recordIdSchema.parse(id);
  const parsed = skillInputSchema.partial().parse(data);

  const skill = await prisma.skill.update({
    where: { id: skillId },
    data: {
      ...(parsed.categoryId !== undefined ? { categoryId: parsed.categoryId } : {}),
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.level !== undefined ? { level: parsed.level } : {}),
      ...(parsed.icon !== undefined ? { icon: parsed.icon || null } : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
    },
  });

  await writeServiceAudit(ctx.actor, {
    action: "UPDATE_SKILL",
    entityType: "Skill",
    entityId: skill.id,
    summary: `Updated skill "${skill.name}" (${skill.level})`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return skill;
}

export async function reorderSkillRecords(
  orderedIds: string[],
  ctx: ServiceExecutionContext,
) {
  const ids = z.array(recordIdSchema).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.skill.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await writeServiceAudit(ctx.actor, {
    action: "REORDER_SKILLS",
    entityType: "Skill",
    summary: `Reordered ${ids.length} skills`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return { success: true };
}

export async function softDeleteSkillRecord(
  id: string,
  ctx: ServiceExecutionContext,
) {
  const skill = await prisma.skill.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: new Date() },
  });

  await writeServiceAudit(ctx.actor, {
    action: "DELETE_SKILL",
    entityType: "Skill",
    entityId: skill.id,
    summary: `Moved skill "${skill.name}" to trash`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return { success: true };
}

export async function restoreSkillRecord(
  id: string,
  ctx: ServiceExecutionContext,
) {
  const skill = await prisma.skill.update({
    where: { id: recordIdSchema.parse(id) },
    data: { deletedAt: null },
  });

  await writeServiceAudit(ctx.actor, {
    action: "RESTORE_SKILL",
    entityType: "Skill",
    entityId: skill.id,
    summary: `Restored skill "${skill.name}" from trash`,
  });

  ctx.invalidate([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return skill;
}
