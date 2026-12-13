import type { Metadata } from "next";
import { PwaRegister } from "@/components/pwa-register";
import { Localized } from "@/components/localized";
import { LocaleSwitcher } from "@/components/locale-switcher";
import "./globals.css";
export const metadata: Metadata = {
  title: "MessHomie — Shared Living, Simplified",
  description: "A secure workspace for shared living and mess management.",
  applicationName: "MessHomie",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "MessHomie", statusBarStyle: "default" },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><PwaRegister /><LocaleSwitcher /><Localized>{children}</Localized></body></html>;
}
