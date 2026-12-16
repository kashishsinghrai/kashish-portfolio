import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { listMessagesForAdmin } from "@/lib/services/messages";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const data = await listMessagesForAdmin();
    return mobileJsonResponse(data);
  });
}
