import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { restoreSkillCategoryRecord } from "@/lib/services/skills";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const category = await restoreSkillCategoryRecord(id, ctx);
    return mobileJsonResponse({ category });
  });
}
