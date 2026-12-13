import type { Metadata } from "next";
import { PwaRegister } from "@/components/pwa-register";
import { Localized } from "@/components/localized";
import { LocaleSwitcher } from "@/components/locale-switcher";
import "./globals.css";
export const metadata: Metadata = {
  title: "MessHub — Shared Living, Simplified",
  description: "A secure workspace for shared living and mess management.",
  applicationName: "MessHub",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "MessHub", statusBarStyle: "default" },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><PwaRegister /><LocaleSwitcher /><Localized>{children}</Localized></body></html>;
}
