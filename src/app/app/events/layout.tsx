import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mess events",
  description: "Coordinate gatherings, attendance and shared activities with your mess members.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
