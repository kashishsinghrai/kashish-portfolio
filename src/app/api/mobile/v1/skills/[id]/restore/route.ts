import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { restoreSkillRecord } from "@/lib/services/skills";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const skill = await restoreSkillRecord(id, ctx);
    return mobileJsonResponse({ skill });
  });
}
