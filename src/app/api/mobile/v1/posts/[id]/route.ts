import { z } from "zod";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import {
  postInputSchema,
  softDeletePostRecord,
  updatePostRecord,
} from "@/lib/services/posts";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const { id } = await context.params;
    const body = await parseJsonBody<Partial<z.input<typeof postInputSchema>>>(r);
    const post = await updatePostRecord(id, body, ctx);
    return mobileJsonResponse({ post });
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const result = await softDeletePostRecord(id, ctx);
    return mobileJsonResponse(result);
  });
}
