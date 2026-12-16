import { createElement as h } from "react";
import { ImageResponse } from "next/og";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const allowedSizes = new Set([180, 192, 512]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ size: string }> },
) {
  const { size: rawSize } = await context.params;
  const size = Number(rawSize);
  if (!allowedSizes.has(size)) {
    return new Response("Not found", { status: 404 });
  }

  const mark = h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: Math.round(size * 0.22),
        background: "linear-gradient(135deg, #7654d6 0%, #5d3db8 100%)",
        color: "#ffffff",
        fontFamily: "sans-serif",
        fontSize: Math.round(size * 0.62),
        fontWeight: 800,
        letterSpacing: "-0.08em",
        paddingRight: Math.round(size * 0.04),
      },
    },
    "M",
  );

  return new ImageResponse(mark, { width: size, height: size });
}
