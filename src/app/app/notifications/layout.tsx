import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Review updates and reminders from your MessHomie workspace.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
