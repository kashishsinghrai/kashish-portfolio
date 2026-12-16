import { rotateMobileRefreshToken } from "@/lib/mobile-auth";
import {
  handlePublicMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";

export async function POST(req: Request) {
  return handlePublicMobileRoute(req, async ({ req: r, ipHash }) => {
    const body = await parseJsonBody(r);
    const tokens = await rotateMobileRefreshToken(body, ipHash);
    return mobileJsonResponse(tokens, { status: 200 });
  });
}
