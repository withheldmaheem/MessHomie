import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Disputes and resolutions",
  description: "Review and resolve shared-living questions with a clear record of decisions.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
