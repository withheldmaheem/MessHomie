import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Invitations and members",
  description: "Manage invitations and membership access for your shared-living workspace.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
