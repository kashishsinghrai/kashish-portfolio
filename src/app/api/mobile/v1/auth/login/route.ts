import { loginMobileAdmin } from "@/lib/mobile-auth";
import {
  handlePublicMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";

export async function POST(req: Request) {
  return handlePublicMobileRoute(req, async ({ req: r, ipHash }) => {
    const body = await parseJsonBody(r);
    const result = await loginMobileAdmin(body, ipHash);
    if (result.kind === "totp_required") {
      return mobileJsonResponse(
        { requiresTotp: true, error: result.error },
        { status: result.status },
      );
    }
    return mobileJsonResponse(result.data, { status: 200 });
  });
}
