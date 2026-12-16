import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { restoreMessageRecord } from "@/lib/services/messages";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const message = await restoreMessageRecord(id, ctx.actor);
    return mobileJsonResponse({ message });
  });
}
