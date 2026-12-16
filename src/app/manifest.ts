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
      { src: "/app-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png", purpose: "any maskable" },
    ],
  };
}
