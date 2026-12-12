import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MessHub — Shared Living, Simplified",
  description: "A secure workspace for shared living and mess management.",
  applicationName: "MessHub",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
