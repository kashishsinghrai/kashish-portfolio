import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  softDeleteMediaRecord,
  updateMediaAltRecord,
} from "@/lib/services/media";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const { id } = await context.params;
    const body = await parseJsonBody<{ alt?: unknown }>(r);
    const media = await updateMediaAltRecord(
      id,
      body?.alt as string,
      ctx.actor,
    );
    return mobileJsonResponse({ media });
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const result = await softDeleteMediaRecord(id, ctx.actor);
    return mobileJsonResponse(result);
  });
}
