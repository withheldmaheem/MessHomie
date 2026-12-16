import type { Metadata } from "next";
export const metadata: Metadata = { title: "Workspace setup", description: "Configure your MessHomie shared-living workspace.", robots: { index: false, follow: false } };
export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
