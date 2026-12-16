import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";
import { reorderProjectRecords } from "@/lib/services/projects";

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    const body = await parseJsonBody<{ orderedIds?: unknown }>(r);
    const result = await reorderProjectRecords(
      body?.orderedIds as string[],
      ctx,
    );
    return mobileJsonResponse(result);
  });
}
