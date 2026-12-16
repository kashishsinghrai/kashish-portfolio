"use server";

import { requireAuth } from "@/lib/session";
import { toWebContext } from "@/lib/services/web-context";
import {
  getSettingRecord,
  setActiveResumeRecord,
  settingsInputSchema,
  updateSettingRecord,
  type SettingsInput,
} from "@/lib/services/settings";

export async function getAdminSetting() {
  await requireAuth();
  return getSettingRecord();
}

export async function updateSettingsAction(
  input: SettingsInput,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  const fullParsed = settingsInputSchema.parse(input);
  return updateSettingRecord(fullParsed, toWebContext(session));
}

export async function setActiveResumeAction(
  resumeUrl: string,
  csrfToken?: string,
) {
  const session = await requireAuth(csrfToken);
  return setActiveResumeRecord(resumeUrl, toWebContext(session));
}
