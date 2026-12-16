import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  getSettingRecord,
  updateSettingRecord,
  type SettingsInput,
} from "@/lib/services/settings";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const setting = await getSettingRecord();
    return mobileJsonResponse({ setting });
  });
}

export async function PATCH(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<Partial<SettingsInput>>(r);
    const setting = await updateSettingRecord(body, ctx);
    return mobileJsonResponse({ setting });
  });
}
