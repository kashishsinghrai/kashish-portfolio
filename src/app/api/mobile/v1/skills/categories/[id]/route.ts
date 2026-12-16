import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  skillCategoryInputSchema,
  softDeleteSkillCategoryRecord,
  updateSkillCategoryRecord,
} from "@/lib/services/skills";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const { id } = await context.params;
    const body =
      await parseJsonBody<Partial<z.input<typeof skillCategoryInputSchema>>>(r);
    const category = await updateSkillCategoryRecord(id, body, ctx);
    return mobileJsonResponse({ category });
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const result = await softDeleteSkillCategoryRecord(id, ctx);
    return mobileJsonResponse(result);
  });
}
