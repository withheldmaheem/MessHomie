import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Meal and mess finance",
  description: "Review deposits, expenses, allocations and settlements in your mess ledger.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
