import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import { reorderAchievementRecords } from "@/lib/services/achievements";

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<{ orderedIds?: unknown }>(r);
    const result = await reorderAchievementRecords(
      body?.orderedIds as string[],
      ctx,
    );
    return mobileJsonResponse(result);
  });
}
