import type { Metadata } from "next";
export const metadata: Metadata = { title: "Owner controls", description: "Manage workspace settings, invitations and owner-level operations for your mess.", robots: { index: false, follow: false } };
export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
