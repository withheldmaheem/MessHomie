import { createElement as h } from "react";
import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET() {
  const image = h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px",
        background: "linear-gradient(135deg, #f7f5fc 0%, #eee7ff 58%, #e8f2c6 100%)",
        color: "#211a32",
        fontFamily: "sans-serif",
      },
    },
    h(
      "div",
      { style: { display: "flex", alignItems: "center", gap: 18 } },
      h("div", { style: { width: 64, height: 64, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 18, background: "#7654d6", color: "#fff", fontSize: 38, fontWeight: 800 } }, "M"),
      h("div", { style: { display: "flex", flexDirection: "column", fontSize: 30, fontWeight: 800 } }, "MessHomie", h("span", { style: { fontSize: 16, fontWeight: 500, color: "#625c70" } }, "Your Mess. Your People. Your Accounts.")),
    ),
    h(
      "div",
      { style: { display: "flex", flexDirection: "column", gap: 18, maxWidth: 900 } },
      h("div", { style: { fontSize: 62, lineHeight: 1.08, fontWeight: 800 } }, "Shared living, ", h("span", { style: { color: "#5d3db8" } }, "in sync.")),
      h("div", { style: { fontSize: 27, lineHeight: 1.4, color: "#625c70" } }, "Meals, bazar, deposits and shared expenses — managed with transparent accounting."),
    ),
    h("div", { style: { display: "flex", fontSize: 19, fontWeight: 700, color: "#5d3db8" } }, "Built for shared living in Bangladesh"),
  );

  return new ImageResponse(image, { width: 1200, height: 630 });
}
