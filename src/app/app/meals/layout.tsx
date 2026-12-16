import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Meal accounting",
  description: "Plan meals, record meal units and review meal corrections.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
