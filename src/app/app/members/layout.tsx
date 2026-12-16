import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mess members",
  description: "Review member information and workspace membership.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
