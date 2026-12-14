import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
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
            "radial-gradient(circle at 15% 15%, rgba(76, 141, 255, 0.22), transparent 45%), radial-gradient(circle at 85% 80%, rgba(45, 212, 191, 0.16), transparent 45%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "12px",
              background: "linear-gradient(135deg, #4C8DFF, #2DD4BF)",
              color: "#070B14",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              fontSize: "20px",
            }}
          >
            KS
          </div>
          <span style={{ fontSize: "24px", color: "#9AA7BF" }}>
            kashishsinghrai.vercel.app
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <span
            style={{
              fontSize: "20px",
              color: "#2DD4BF",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Open to internships · Ahmedabad, India
          </span>
          <div style={{ fontSize: "64px", fontWeight: 700, lineHeight: 1.08 }}>
            Kashish Singh
          </div>
          <div style={{ fontSize: "28px", color: "#9AA7BF", maxWidth: "900px" }}>
            Backend-focused full-stack developer building web and mobile apps with
            Next.js, Node.js, Flutter, and PostgreSQL.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "20px",
            color: "#9AA7BF",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            paddingTop: "24px",
          }}
        >
          <span>B.Tech CSE &apos;28, Rai University</span>
          <span>kashishsingh.tech@gmail.com</span>
        </div>
      </div>
    ),
    size,
  );
}
