import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mess governance",
  description: "Manage member decisions, roles and governance processes for your mess.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
