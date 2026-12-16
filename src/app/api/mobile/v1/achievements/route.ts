import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  achievementInputSchema,
  createAchievementRecord,
  listAchievementsForAdmin,
} from "@/lib/services/achievements";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const data = await listAchievementsForAdmin();
    return mobileJsonResponse(data);
  });
}

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<z.input<typeof achievementInputSchema>>(r);
    const achievement = await createAchievementRecord(body, ctx);
    return mobileJsonResponse({ achievement }, { status: 201 });
  });
}
