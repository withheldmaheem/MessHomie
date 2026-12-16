import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Budget planner",
  description: "Plan shared household spending and compare budget targets with recorded expenses.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
