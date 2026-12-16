import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MessHomie — Smart Shared Living",
    short_name: "MessHomie",
    description: "Manage shared meals, bazar, deposits and shared-living expenses in one workspace.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#f7f5fc",
    theme_color: "#7654d6",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
