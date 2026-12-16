import { handleProtectedMobileRoute, mobileJsonResponse } from "@/lib/mobile-http";
import { handleMobileMediaUploadRequest } from "@/lib/mobile-media";
import { listMediaForAdmin } from "@/lib/services/media";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const data = await listMediaForAdmin();
    return mobileJsonResponse(data);
  });
}

export async function POST(req: Request) {
  return handleMobileMediaUploadRequest(req, { defaultAltFromFilename: false });
}
