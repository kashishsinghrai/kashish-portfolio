import { ImageResponse } from "next/og";
import { getPublicProjectBySlug } from "@/lib/content";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ProjectOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = await getPublicProjectBySlug(slug);

  const title = project?.title ?? "Project Case Study";
  const summary =
    project?.summary ??
    "Full-stack engineering case study by Kashish Singh.";
  const tags = project?.techTags.slice(0, 5) ?? [];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          backgroundColor: "#070B14",
          color: "#E8ECF5",
          fontFamily: "sans-serif",
          backgroundImage:
            "radial-gradient(circle at 20% 20%, rgba(76, 141, 255, 0.2), transparent 50%)",
        }}
      >
        <div style={{ fontSize: "22px", color: "#2DD4BF" }}>
          Kashish Singh · Project Case Study
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: "58px", fontWeight: 700, lineHeight: 1.1 }}>
            {title}
          </div>
          <div style={{ fontSize: "26px", color: "#9AA7BF", maxWidth: "960px" }}>
            {summary}
          </div>
        </div>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
          {tags.map((tag) => (
            <span
              key={tag}
              style={{
                padding: "8px 16px",
                borderRadius: "10px",
                backgroundColor: "#151C31",
                border: "1px solid rgba(255,255,255,0.12)",
                fontSize: "20px",
                color: "#E8ECF5",
              }}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
