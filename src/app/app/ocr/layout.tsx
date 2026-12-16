import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Receipt scanning",
  description: "Extract receipt details for review before submitting an expense.",
  robots: { index: false, follow: false },
};

export default function RouteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
