import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import { reorderSkillCategoryRecords } from "@/lib/services/skills";

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<{ orderedIds?: unknown }>(r);
    const result = await reorderSkillCategoryRecords(
      body?.orderedIds as string[],
      ctx,
    );
    return mobileJsonResponse(result);
  });
}
