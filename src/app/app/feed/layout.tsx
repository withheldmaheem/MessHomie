import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community feed",
  description: "Keep up with updates and conversations in your shared-living community.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
