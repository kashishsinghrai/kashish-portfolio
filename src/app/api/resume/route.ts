import { readFileSync } from "node:fs";
import path from "node:path";
import { getPublicSetting } from "@/lib/content";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const download = url.searchParams.get("download") === "1";
  const setting = await getPublicSetting();
  const filename = setting.resumeFilename || "Kashish_Singh_Resume.pdf";
  const disposition = `${download ? "attachment" : "inline"}; filename="${filename.replace(/["\r\n]/g, "")}"`;

  // If admin configured an external storage URL, proxy or redirect safely.
  if (
    setting.resumeUrl &&
    /^https?:\/\//i.test(setting.resumeUrl)
  ) {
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
      // Fall through to local resume PDF fallback
    }
  }

  const localPath = path.join(process.cwd(), "public", "Kashish_Singh_Resume.pdf");
  const buffer = readFileSync(localPath);
  return new Response(buffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": disposition,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
