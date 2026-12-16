import {
  handleProtectedMobileRoute,
  mobileCsvResponse,
} from "@/lib/mobile-http";
import { exportMessagesCsvForAdmin } from "@/lib/services/messages";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async ({ ctx }) => {
    const { csv, filename } = await exportMessagesCsvForAdmin(ctx.actor);
    return mobileCsvResponse(csv, filename);
  });
}
