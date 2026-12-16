import { verifyOtpAndResetAdminPassword } from "@/lib/password-reset-otp";
import {
  handlePublicMobileRoute,
  mobileJsonResponse,
  parseJsonBody,
} from "@/lib/mobile-http";

export async function POST(req: Request) {
  return handlePublicMobileRoute(req, async ({ req: r, ipHash }) => {
    const body = await parseJsonBody(r);
    const result = await verifyOtpAndResetAdminPassword(body, {
      ipHash,
      source: "mobile",
    });
    return mobileJsonResponse(result);
  });
}
