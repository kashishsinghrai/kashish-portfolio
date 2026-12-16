import { changePasswordFromMobile } from "@/lib/mobile-auth";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, auth }) => {
    const body = await parseJsonBody(r);
    const result = await changePasswordFromMobile(body, auth);
    return mobileJsonResponse(result);
  });
}
