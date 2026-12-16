import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bazar planning and shopping lists",
  description: "Assign bazar duties, record purchases and attach receipts in your MessHomie workspace.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
