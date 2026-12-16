import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { restoreAchievementRecord } from "@/lib/services/achievements";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const achievement = await restoreAchievementRecord(id, ctx);
    return mobileJsonResponse({ achievement });
  });
}
