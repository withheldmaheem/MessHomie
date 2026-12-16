import type { Metadata } from "next";
export const metadata: Metadata = { title: "Reports and audit", description: "Review financial reports and audit records for your mess.", robots: { index: false, follow: false } };
export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
