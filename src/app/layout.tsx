import type { Metadata } from "next";
import { PwaRegister } from "@/components/pwa-register";
import { Localized } from "@/components/localized";
import { LocaleSwitcher } from "@/components/locale-switcher";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  ...(siteUrl ? { alternates: { canonical: "/" } } : {}),
  title: {
    default: "MessHomie — Mess Management & Shared Living App",
    template: "%s | MessHomie",
  },
  description:
    "Manage shared meals, bazar, deposits and household expenses with transparent meal accounting. MessHomie makes shared living simpler for communities in Bangladesh.",
  applicationName: "MessHomie",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "MessHomie", statusBarStyle: "default" },
  openGraph: {
    type: "website",
    siteName: "MessHomie",
    title: "MessHomie — Mess Management & Shared Living App",
    description:
      "Manage shared meals, bazar, deposits and household expenses with transparent meal accounting for shared living in Bangladesh.",
    ...(siteUrl ? { url: siteUrl } : {}),
  },
  twitter: {
    card: "summary_large_image",
    title: "MessHomie — Mess Management & Shared Living App",
    description:
      "Manage shared meals, bazar, deposits and household expenses with transparent meal accounting.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><PwaRegister /><LocaleSwitcher /><Localized>{children}</Localized></body></html>;
}
