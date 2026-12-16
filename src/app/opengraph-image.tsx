import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "MessHomie — mess management and shared living";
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
          padding: "72px",
          background: "linear-gradient(135deg, #f7f5fc 0%, #eee7ff 58%, #e8f2c6 100%)",
          color: "#211a32",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 64, height: 64, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 18, background: "#7654d6", color: "#fff", fontSize: 38, fontWeight: 800 }}>M</div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 30, fontWeight: 800 }}>MessHomie<span style={{ fontSize: 16, fontWeight: 500, color: "#625c70" }}>Your Mess. Your People. Your Accounts.</span></div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 900 }}>
          <div style={{ fontSize: 62, lineHeight: 1.08, fontWeight: 800 }}>Shared living, <span style={{ color: "#5d3db8" }}>in sync.</span></div>
          <div style={{ fontSize: 27, lineHeight: 1.4, color: "#625c70" }}>Meals, bazar, deposits and shared expenses — managed with transparent accounting.</div>
        </div>
        <div style={{ display: "flex", fontSize: 19, fontWeight: 700, color: "#5d3db8" }}>Built for shared living in Bangladesh</div>
      </div>
    ),
    { ...size },
  );
}
