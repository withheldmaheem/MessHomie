import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Private messages",
  description: "Communicate with members of your MessHomie workspace.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
