import { handleMobileMediaUploadRequest } from "@/lib/mobile-media";

export async function POST(req: Request) {
  return handleMobileMediaUploadRequest(req, { defaultAltFromFilename: true });
}
