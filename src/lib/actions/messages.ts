"use server";

import { requireAuth } from "@/lib/session";
import { toWebActor } from "@/lib/services/web-context";
import {
  exportMessagesCsvForAdmin,
  listMessagesForAdmin,
  restoreMessageRecord,
  softDeleteMessageRecord,
  updateMessageFlags,
} from "@/lib/services/messages";

export async function getAdminMessages() {
  await requireAuth();
  return listMessagesForAdmin();
}

export async function setMessageReadAction(
  id: string,
  read: boolean,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return updateMessageFlags(id, { read }, toWebActor(session));
}

export async function setMessageArchivedAction(
  id: string,
  archived: boolean,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return updateMessageFlags(id, { archived }, toWebActor(session));
}

export async function softDeleteMessage(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return softDeleteMessageRecord(id, toWebActor(session));
}

export async function restoreMessage(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return restoreMessageRecord(id, toWebActor(session));
}

export async function exportMessagesCsvAction(csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return exportMessagesCsvForAdmin(toWebActor(session));
}
