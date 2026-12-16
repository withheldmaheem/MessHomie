import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leave calendar",
  description: "Submit and review member leave requests and shared schedules.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
