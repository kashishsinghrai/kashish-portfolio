import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { restoreProjectRecord } from "@/lib/services/projects";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const project = await restoreProjectRecord(id, ctx);
    return mobileJsonResponse({ project });
  });
}
