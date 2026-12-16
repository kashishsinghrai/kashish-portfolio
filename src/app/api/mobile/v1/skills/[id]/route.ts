import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  skillInputSchema,
  softDeleteSkillRecord,
  updateSkillRecord,
} from "@/lib/services/skills";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const { id } = await context.params;
    const body = await parseJsonBody<Partial<z.input<typeof skillInputSchema>>>(r);
    const skill = await updateSkillRecord(id, body, ctx);
    return mobileJsonResponse({ skill });
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const result = await softDeleteSkillRecord(id, ctx);
    return mobileJsonResponse(result);
  });
}
