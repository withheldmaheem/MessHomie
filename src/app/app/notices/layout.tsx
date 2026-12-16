import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mess notices",
  description: "Publish and review important announcements for mess members.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
