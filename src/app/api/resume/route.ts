import { readFileSync } from "node:fs";
import path from "node:path";
import { getPublicSetting, isValidUploadedResumeUrl } from "@/lib/content";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const download = url.searchParams.get("download") === "1";
  const setting = await getPublicSetting();

  if (!isValidUploadedResumeUrl(setting.resumeUrl)) {
    return Response.json(
      { error: "Resume has not been uploaded yet." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const filename = setting.resumeFilename || "Kashish_Singh_Resume.pdf";
  const disposition = `${download ? "attachment" : "inline"}; filename="${filename.replace(/["\r\n]/g, "")}"`;

  if (/^https?:\/\//i.test(setting.resumeUrl)) {
    try {
      const upstream = await fetch(setting.resumeUrl);
      if (upstream.ok) {
        const bytes = await upstream.arrayBuffer();
        return new Response(bytes, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": disposition,
            "Cache-Control": "public, max-age=300",
          },
        });
      }
    } catch {
      return Response.json(
        { error: "Resume PDF could not be retrieved." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  if (setting.resumeUrl.startsWith("/uploads/")) {
    try {
      const uploadsDir = path.resolve(process.cwd(), "public", "uploads");
      const candidate = path.resolve(
        uploadsDir,
        path.basename(setting.resumeUrl),
      );
      if (candidate.startsWith(uploadsDir + path.sep)) {
        const uploadedPdf = readFileSync(candidate);
        return new Response(uploadedPdf, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": disposition,
            "Cache-Control": "public, max-age=300",
          },
        });
      }
    } catch {
      return Response.json(
        { error: "Uploaded resume PDF file is missing." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  return Response.json(
    { error: "Resume has not been uploaded yet." },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}
