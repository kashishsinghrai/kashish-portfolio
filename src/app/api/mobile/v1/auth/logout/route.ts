import { logoutMobileSession } from "@/lib/mobile-auth";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ auth }) => {
    await logoutMobileSession(auth);
    return mobileJsonResponse({ success: true });
  });
}
