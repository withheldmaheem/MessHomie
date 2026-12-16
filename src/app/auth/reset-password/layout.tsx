import type { Metadata } from "next";
export const metadata: Metadata = { title: "Choose a new password", description: "Set a new password to regain access to your MessHomie account.", robots: { index: false, follow: false } };
export default function AuthRouteLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
