import { assertSameOrigin } from "@/lib/csrf";
import { requireAuth } from "@/lib/session";
import { ServiceError } from "@/lib/services/context";
import { uploadMediaAsset } from "@/lib/services/media";
import { toWebActor } from "@/lib/services/web-context";

export async function POST(req: Request) {
  try {
    if (!assertSameOrigin(req)) {
      return Response.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const csrfHeader = req.headers.get("x-csrf-token") ?? "";
    const session = await requireAuth(csrfHeader);

    const formData = await req.formData();
    const file = formData.get("file");
    const alt = String(formData.get("alt") ?? "").trim();

    if (!(file instanceof File)) {
      return Response.json(
        { error: "Select a file to upload." },
        { status: 400 },
      );
    }

    const media = await uploadMediaAsset({ file, alt }, toWebActor(session));
    return Response.json({ media }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to upload asset.";
    if (error instanceof ServiceError) {
      return Response.json({ error: message }, { status: error.statusCode });
    }
    const status =
      message.includes("Unauthorized") || message.includes("CSRF") ? 401 : 400;
    return Response.json({ error: message }, { status });
  }
}
