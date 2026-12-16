import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { restoreExperienceRecord } from "@/lib/services/experience";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const experience = await restoreExperienceRecord(id, ctx);
    return mobileJsonResponse({ experience });
  });
}
