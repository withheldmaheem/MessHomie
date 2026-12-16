import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Manager handover",
  description: "Coordinate management handovers and preserve operational continuity.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
