import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  createSkillCategoryRecord,
  skillCategoryInputSchema,
} from "@/lib/services/skills";

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body =
      await parseJsonBody<z.input<typeof skillCategoryInputSchema>>(r);
    const category = await createSkillCategoryRecord(body, ctx);
    return mobileJsonResponse({ category }, { status: 201 });
  });
}
