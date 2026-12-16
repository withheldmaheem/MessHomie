import type { Metadata } from "next";
export const metadata: Metadata = { title: "Mess polls", description: "Create and participate in member polls and shared decisions.", robots: { index: false, follow: false } };
export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
