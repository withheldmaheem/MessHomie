import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bill reminders",
  description: "Track shared household bill reminders and payment responsibilities.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
