"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import { invalidatePortfolioTags, PORTFOLIO_TAGS } from "@/lib/cache-tags";
import { getTrashCutoffDate } from "@/lib/trash";
import {
  contentStatusSchema,
  skillLevelSchema,
  slugSchema,
} from "@/lib/validation";

const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required.").max(60),
  slug: slugSchema,
  status: contentStatusSchema.default("PUBLISHED"),
});

const skillSchema = z.object({
  categoryId: z.string().uuid("Select a valid category."),
  name: z.string().trim().min(1, "Skill name is required.").max(60),
  level: skillLevelSchema.default("CORE"),
  icon: z.string().trim().max(40).optional().nullable(),
  status: contentStatusSchema.default("PUBLISHED"),
});

export async function getAdminSkills() {
  await requireAuth();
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

export async function createSkillCategory(
  data: z.input<typeof categorySchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const parsed = categorySchema.parse(data);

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

  await recordAuditLog({
    actorId: session.sub,
    action: "CREATE_SKILL_CATEGORY",
    entityType: "SkillCategory",
    entityId: category.id,
    summary: `Created skill category "${category.name}"`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return category;
}

export async function updateSkillCategory(
  id: string,
  data: Partial<z.input<typeof categorySchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const categoryId = z.string().uuid().parse(id);
  const parsed = categorySchema.partial().parse(data);

  const category = await prisma.skillCategory.update({
    where: { id: categoryId },
    data: {
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.slug !== undefined ? { slug: parsed.slug } : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
    },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "UPDATE_SKILL_CATEGORY",
    entityType: "SkillCategory",
    entityId: category.id,
    summary: `Updated skill category "${category.name}"`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return category;
}

export async function reorderSkillCategories(
  orderedIds: string[],
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const ids = z.array(z.string().uuid()).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.skillCategory.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await recordAuditLog({
    actorId: session.sub,
    action: "REORDER_SKILL_CATEGORIES",
    entityType: "SkillCategory",
    summary: `Reordered ${ids.length} skill categories`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return { success: true };
}

export async function softDeleteSkillCategory(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const category = await prisma.skillCategory.update({
    where: { id: z.string().uuid().parse(id) },
    data: { deletedAt: new Date() },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "DELETE_SKILL_CATEGORY",
    entityType: "SkillCategory",
    entityId: category.id,
    summary: `Moved skill category "${category.name}" to trash`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return { success: true };
}

export async function restoreSkillCategory(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const category = await prisma.skillCategory.update({
    where: { id: z.string().uuid().parse(id) },
    data: { deletedAt: null },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "RESTORE_SKILL_CATEGORY",
    entityType: "SkillCategory",
    entityId: category.id,
    summary: `Restored skill category "${category.name}" from trash`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return category;
}

export async function createSkill(
  data: z.input<typeof skillSchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const parsed = skillSchema.parse(data);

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

  await recordAuditLog({
    actorId: session.sub,
    action: "CREATE_SKILL",
    entityType: "Skill",
    entityId: skill.id,
    summary: `Added skill "${skill.name}" (${skill.level})`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return skill;
}

export async function updateSkill(
  id: string,
  data: Partial<z.input<typeof skillSchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const skillId = z.string().uuid().parse(id);
  const parsed = skillSchema.partial().parse(data);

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

  await recordAuditLog({
    actorId: session.sub,
    action: "UPDATE_SKILL",
    entityType: "Skill",
    entityId: skill.id,
    summary: `Updated skill "${skill.name}" (${skill.level})`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return skill;
}

export async function reorderSkills(orderedIds: string[], csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const ids = z.array(z.string().uuid()).min(1).parse(orderedIds);

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.skill.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );

  await recordAuditLog({
    actorId: session.sub,
    action: "REORDER_SKILLS",
    entityType: "Skill",
    summary: `Reordered ${ids.length} skills`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return { success: true };
}

export async function softDeleteSkill(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const skill = await prisma.skill.update({
    where: { id: z.string().uuid().parse(id) },
    data: { deletedAt: new Date() },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "DELETE_SKILL",
    entityType: "Skill",
    entityId: skill.id,
    summary: `Moved skill "${skill.name}" to trash`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return { success: true };
}

export async function restoreSkill(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  const skill = await prisma.skill.update({
    where: { id: z.string().uuid().parse(id) },
    data: { deletedAt: null },
  });

  await recordAuditLog({
    actorId: session.sub,
    action: "RESTORE_SKILL",
    entityType: "Skill",
    entityId: skill.id,
    summary: `Restored skill "${skill.name}" from trash`,
  });

  invalidatePortfolioTags([PORTFOLIO_TAGS.skills], ["/", "/about"]);
  return skill;
}
