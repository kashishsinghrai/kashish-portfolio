import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { purgeMediaAsset } from "@/lib/services/media";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const result = await purgeMediaAsset(id, ctx.actor);
    return mobileJsonResponse(result);
  });
}
