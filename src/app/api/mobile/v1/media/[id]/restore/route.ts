import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { restoreMediaRecord } from "@/lib/services/media";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const media = await restoreMediaRecord(id, ctx.actor);
    return mobileJsonResponse({ media });
  });
}
