"use server";

import { z } from "zod";
import { requireAuth } from "@/lib/session";
import { toWebContext } from "@/lib/services/web-context";
import {
  createSkillCategoryRecord,
  createSkillRecord,
  listSkillsForAdmin,
  reorderSkillCategoryRecords,
  reorderSkillRecords,
  restoreSkillCategoryRecord,
  restoreSkillRecord,
  skillCategoryInputSchema,
  skillInputSchema,
  softDeleteSkillCategoryRecord,
  softDeleteSkillRecord,
  updateSkillCategoryRecord,
  updateSkillRecord,
} from "@/lib/services/skills";

export async function getAdminSkills() {
  await requireAuth();
  return listSkillsForAdmin();
}

export async function createSkillCategory(
  data: z.input<typeof skillCategoryInputSchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return createSkillCategoryRecord(data, toWebContext(session));
}

export async function updateSkillCategory(
  id: string,
  data: Partial<z.input<typeof skillCategoryInputSchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return updateSkillCategoryRecord(id, data, toWebContext(session));
}

export async function reorderSkillCategories(
  orderedIds: string[],
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return reorderSkillCategoryRecords(orderedIds, toWebContext(session));
}

export async function softDeleteSkillCategory(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return softDeleteSkillCategoryRecord(id, toWebContext(session));
}

export async function restoreSkillCategory(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return restoreSkillCategoryRecord(id, toWebContext(session));
}

export async function createSkill(
  data: z.input<typeof skillInputSchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return createSkillRecord(data, toWebContext(session));
}

export async function updateSkill(
  id: string,
  data: Partial<z.input<typeof skillInputSchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return updateSkillRecord(id, data, toWebContext(session));
}

export async function reorderSkills(orderedIds: string[], csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return reorderSkillRecords(orderedIds, toWebContext(session));
}

export async function softDeleteSkill(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return softDeleteSkillRecord(id, toWebContext(session));
}

export async function restoreSkill(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return restoreSkillRecord(id, toWebContext(session));
}
