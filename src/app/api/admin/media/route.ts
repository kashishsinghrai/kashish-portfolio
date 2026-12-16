import { prisma } from "@/lib/db";
import { assertSameOrigin } from "@/lib/csrf";
import { requireAuth } from "@/lib/session";
import { recordAuditLog } from "@/lib/audit";
import {
  uploadFileToStorage,
  validateUploadFile,
} from "@/lib/storage";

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
      return Response.json({ error: "Select a file to upload." }, { status: 400 });
    }

    if (alt.length < 2 || alt.length > 240) {
      return Response.json(
        { error: "Descriptive alt text (2-240 characters) is required." },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const check = validateUploadFile({
      mimeType: file.type,
      sizeBytes: file.size,
      buffer,
    });
    if (!check.ok) {
      return Response.json({ error: check.error }, { status: 400 });
    }

    const stored = await uploadFileToStorage({
      filename: file.name,
      mimeType: file.type,
      buffer,
      extension: check.extension,
    });

    const media = await prisma.media.create({
      data: {
        filename: file.name.slice(0, 180),
        url: stored.url,
        mimeType: file.type,
        sizeBytes: file.size,
        alt,
        provider: stored.provider,
        storageKey: stored.storageKey,
        status: "PUBLISHED",
      },
    });

    await recordAuditLog({
      actorId: session.sub,
      action: "UPLOAD_MEDIA",
      entityType: "Media",
      entityId: media.id,
      summary: `Uploaded "${media.filename}" (${stored.provider})`,
    });

    return Response.json({ media }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to upload asset.";
    const status = message.includes("Unauthorized") || message.includes("CSRF")
      ? 401
      : 400;
    return Response.json({ error: message }, { status });
  }
}
