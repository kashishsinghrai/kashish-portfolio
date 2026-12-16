import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { restorePostRecord } from "@/lib/services/posts";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { id } = await context.params;
    const post = await restorePostRecord(id, ctx);
    return mobileJsonResponse({ post });
  });
}
