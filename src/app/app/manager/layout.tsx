import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Manager dashboard",
  description: "Coordinate day-to-day mess operations with manager tools.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
