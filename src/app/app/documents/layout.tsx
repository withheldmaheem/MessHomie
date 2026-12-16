import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shared documents",
  description: "Access documents shared with members of your MessHomie workspace.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
