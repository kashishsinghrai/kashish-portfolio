import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  achievementInputSchema,
  softDeleteAchievementRecord,
  updateAchievementRecord,
} from "@/lib/services/achievements";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const { id } = await context.params;
    const body =
      await parseJsonBody<Partial<z.input<typeof achievementInputSchema>>>(r);
    const achievement = await updateAchievementRecord(id, body, ctx);
    return mobileJsonResponse({ achievement });
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const result = await softDeleteAchievementRecord(id, ctx);
    return mobileJsonResponse(result);
  });
}
