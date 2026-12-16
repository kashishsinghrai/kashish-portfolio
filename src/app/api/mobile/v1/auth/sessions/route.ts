import { listSessionsForMobile } from "@/lib/mobile-auth";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async ({ auth }) => {
    const data = await listSessionsForMobile(auth);
    return mobileJsonResponse(data);
  });
}
