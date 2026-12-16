import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Maintenance requests",
  description: "Track maintenance requests and follow their resolution.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
