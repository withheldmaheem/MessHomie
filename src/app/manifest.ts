import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MessHub — Smart Shared Living",
    short_name: "MessHub",
    description: "A secure workspace for shared living and mess management.",
    start_url: "/app",\n    scope: "/",
    display: "standalone",
    background_color: "#f7f5fc",
    theme_color: "#7654d6",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
