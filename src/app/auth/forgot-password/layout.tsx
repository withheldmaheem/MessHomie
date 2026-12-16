import type { Metadata } from "next";
export const metadata: Metadata = { title: "Reset your password", description: "Request a secure password reset for your MessHomie account.", robots: { index: false, follow: false } };
export default function AuthRouteLayout({ children }: Readonly<{ children: React.ReactNode }>) { return children; }
