"use server";

import { requireAuth } from "@/lib/session";
import { toWebActor } from "@/lib/services/web-context";
import {
  listMediaForAdmin,
  listPdfMediaForAdmin,
  purgeMediaAsset,
  restoreMediaRecord,
  softDeleteMediaRecord,
  updateMediaAltRecord,
} from "@/lib/services/media";

export interface ResumeMediaOption {
  id: string;
  filename: string;
  url: string;
  sizeBytes: number;
  provider: string;
  createdAt: string;
}

export async function getAdminMedia() {
  await requireAuth();
  return listMediaForAdmin();
}

export async function getAdminPdfMedia(): Promise<ResumeMediaOption[]> {
  await requireAuth();
  return listPdfMediaForAdmin();
}

export async function updateMediaAltAction(
  id: string,
  alt: string,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return updateMediaAltRecord(id, alt, toWebActor(session));
}

export async function softDeleteMedia(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return softDeleteMediaRecord(id, toWebActor(session));
}

export async function restoreMedia(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return restoreMediaRecord(id, toWebActor(session));
}

export async function purgeMediaForever(id: string, csrfToken?: string) {
  const session = await requireAuth(csrfToken);
  return purgeMediaAsset(id, toWebActor(session));
}
