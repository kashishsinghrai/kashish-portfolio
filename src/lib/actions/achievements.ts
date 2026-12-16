"use server";

import { z } from "zod";
import { requireAuth } from "@/lib/session";
import { toWebContext } from "@/lib/services/web-context";
import {
  achievementInputSchema,
  createAchievementRecord,
  listAchievementsForAdmin,
  reorderAchievementRecords,
  restoreAchievementRecord,
  softDeleteAchievementRecord,
  updateAchievementRecord,
} from "@/lib/services/achievements";

export async function getAdminAchievements() {
  await requireAuth();
  return listAchievementsForAdmin();
}

export async function createAchievement(
  data: z.input<typeof achievementInputSchema>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return createAchievementRecord(data, toWebContext(session));
}

export async function updateAchievement(
  id: string,
  data: Partial<z.input<typeof achievementInputSchema>>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return updateAchievementRecord(id, data, toWebContext(session));
}

export async function reorderAchievements(
  orderedIds: string[],
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return reorderAchievementRecords(orderedIds, toWebContext(session));
}

export async function softDeleteAchievement(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return softDeleteAchievementRecord(id, toWebContext(session));
}

export async function restoreAchievement(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return restoreAchievementRecord(id, toWebContext(session));
}
