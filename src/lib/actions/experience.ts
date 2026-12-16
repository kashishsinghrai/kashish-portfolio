"use server";

import { z } from "zod";
import { requireAuth } from "@/lib/session";
import { toWebContext } from "@/lib/services/web-context";
import {
  createExperienceRecord,
  experienceInputSchema,
  listExperiencesForAdmin,
  reorderExperienceRecords,
  restoreExperienceRecord,
  softDeleteExperienceRecord,
  updateExperienceRecord,
} from "@/lib/services/experience";

export async function getAdminExperiences() {
  await requireAuth();
  return listExperiencesForAdmin();
}

export async function createExperience(
  data: z.input<typeof experienceInputSchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return createExperienceRecord(data, toWebContext(session));
}

export async function updateExperience(
  id: string,
  data: Partial<z.input<typeof experienceInputSchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return updateExperienceRecord(id, data, toWebContext(session));
}

export async function reorderExperiences(
  orderedIds: string[],
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return reorderExperienceRecords(orderedIds, toWebContext(session));
}

export async function softDeleteExperience(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return softDeleteExperienceRecord(id, toWebContext(session));
}

export async function restoreExperience(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return restoreExperienceRecord(id, toWebContext(session));
}
