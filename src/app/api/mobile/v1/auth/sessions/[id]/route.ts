import { revokeAnySessionById } from "@/lib/mobile-auth";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ auth }) => {
    const { id } = await context.params;
    const result = await revokeAnySessionById(id, auth);
    return mobileJsonResponse(result);
  });
}
