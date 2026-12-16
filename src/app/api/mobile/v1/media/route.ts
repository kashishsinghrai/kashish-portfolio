import { getSiteUrl } from "@/lib/env";
import {
  handleProtectedMobileRoute,
  mobileJsonResponse,
} from "@/lib/mobile-http";
import { ServiceError } from "@/lib/services/context";
import { listMediaForAdmin, uploadMediaAsset } from "@/lib/services/media";

export async function GET(req: Request) {
  return handleProtectedMobileRoute(req, async () => {
    const data = await listMediaForAdmin();
    return mobileJsonResponse(data);
  });
}

export async function POST(req: Request) {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    let formData: FormData;
    try {
      formData = await r.formData();
    } catch {
      throw new ServiceError("Expected multipart/form-data payload.", 400);
    }

    const file = formData.get("file");
    const alt = String(formData.get("alt") ?? "").trim();
    if (!(file instanceof File)) {
      throw new ServiceError("Select a file to upload.", 400);
    }

    const media = await uploadMediaAsset({ file, alt }, ctx.actor);
    const publicUrl = media.url.startsWith("/")
      ? `${getSiteUrl()}${media.url}`
      : media.url;

    return mobileJsonResponse(
      { media, url: media.url, publicUrl },
      { status: 201 },
    );
  });
}
