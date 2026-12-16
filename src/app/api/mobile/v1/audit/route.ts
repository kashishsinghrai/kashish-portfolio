import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { listAuditEntriesForAdmin } from "@/lib/services/dashboard";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r }) => {
    const url = new URL(r.url);
    const rawLimit = Number(url.searchParams.get("limit") ?? "50");
    const items = await listAuditEntriesForAdmin(
      Number.isFinite(rawLimit) ? rawLimit : 50,
    );
    return mobileJsonResponse({ items });
  });
}
