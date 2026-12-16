import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import { reorderExperienceRecords } from "@/lib/services/experience";

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<{ orderedIds?: unknown }>(r);
    const result = await reorderExperienceRecords(
      body?.orderedIds as string[],
      ctx,
    );
    return mobileJsonResponse(result);
  });
}
