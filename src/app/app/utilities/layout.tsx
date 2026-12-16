import type { Metadata } from "next";
export const metadata: Metadata = { title: "Shared utilities", description: "Manage shared utility information and household services.", robots: { index: false, follow: false } };
export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
