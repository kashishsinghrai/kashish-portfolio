import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  messageUpdateSchema,
  softDeleteMessageRecord,
  updateMessageFlags,
} from "@/lib/services/messages";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const { id } = await context.params;
    const body = await parseJsonBody<z.input<typeof messageUpdateSchema>>(r);
    const message = await updateMessageFlags(id, body, ctx.actor);
    return mobileJsonResponse({ message });
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const result = await softDeleteMessageRecord(id, ctx.actor);
    return mobileJsonResponse(result);
  });
}
