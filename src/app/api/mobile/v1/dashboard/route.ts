import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { getAdminDashboardStats } from "@/lib/services/dashboard";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const stats = await getAdminDashboardStats();
    return mobileJsonResponse(stats);
  });
}
