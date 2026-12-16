import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import { reorderPostRecords } from "@/lib/services/posts";

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<{ orderedIds?: unknown }>(r);
    const result = await reorderPostRecords(body?.orderedIds as string[], ctx);
    return mobileJsonResponse(result);
  });
}
