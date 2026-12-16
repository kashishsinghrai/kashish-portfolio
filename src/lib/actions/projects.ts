"use server";

import { requireAuth } from "@/lib/session";
import { toWebContext } from "@/lib/services/web-context";
import {
  createProjectRecord,
  listProjectsForAdmin,
  reorderProjectRecords,
  restoreProjectRecord,
  softDeleteProjectRecord,
  updateProjectRecord,
  type ProjectInput,
} from "@/lib/services/projects";

export type { ProjectInput };

export async function getAdminProjects() {
  await requireAuth();
  return listProjectsForAdmin();
}

export async function createProject(data: ProjectInput, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return createProjectRecord(data, toWebContext(session));
}

export async function updateProject(
  id: string,
  data: Partial<ProjectInput>,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return updateProjectRecord(id, data, toWebContext(session));
}

export async function reorderProjects(orderedIds: string[], csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return reorderProjectRecords(orderedIds, toWebContext(session));
}

export async function softDeleteProject(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return softDeleteProjectRecord(id, toWebContext(session));
}

export async function restoreProject(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return restoreProjectRecord(id, toWebContext(session));
}
