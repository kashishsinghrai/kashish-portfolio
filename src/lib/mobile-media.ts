import "server-only";
import path from "node:path";
import { getSiteUrl } from "@/lib/env";
import { handleProtectedMobileRoute, mobileJsonResponse } from "@/lib/mobile-http";
import { ServiceError } from "@/lib/services/context";
import { uploadMediaAsset } from "@/lib/services/media";

function deriveFallbackAlt(filename: string): string {
  const base = path
    .basename(filename, path.extname(filename))
    .replace(/[-_]+/g, " ")
    .trim();
  if (base.length >= 2) {
    return base.slice(0, 240);
  }
  return "Uploaded media asset";
}

export async function handleMobileMediaUploadRequest(
  req: Request,
  options?: { defaultAltFromFilename?: boolean },
): Promise<Response> {
  return handleProtectedMobileRoute(req, async ({ req: r, ctx }) => {
    let formData: FormData;
    try {
      formData = await r.formData();
    } catch {
      throw new ServiceError("Expected multipart/form-data payload.", 400);
    }

    const file = formData.get("file") ?? formData.get("image");
    if (!(file instanceof File)) {
      throw new ServiceError("Select a file to upload.", 400);
    }

    const rawAlt = String(formData.get("alt") ?? "").trim();
    const alt =
      rawAlt || (options?.defaultAltFromFilename ? deriveFallbackAlt(file.name) : "");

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
