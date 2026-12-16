import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  experienceInputSchema,
  softDeleteExperienceRecord,
  updateExperienceRecord,
} from "@/lib/services/experience";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const { id } = await context.params;
    const body =
      await parseJsonBody<Partial<z.input<typeof experienceInputSchema>>>(r);
    const experience = await updateExperienceRecord(id, body, ctx);
    return mobileJsonResponse({ experience });
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const result = await softDeleteExperienceRecord(id, ctx);
    return mobileJsonResponse(result);
  });
}
