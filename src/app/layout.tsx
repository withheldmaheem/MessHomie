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
    default: "MessHomie — Smart Mess Management & Shared Living App",
    template: "%s | MessHomie",
  },
  description:
    "Manage meals, bazar, deposits and shared expenses with clear accounting. MessHomie simplifies shared living for households and communities in Bangladesh.",
  applicationName: "MessHomie",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "MessHomie", statusBarStyle: "default" },
  openGraph: {
    type: "website",
    siteName: "MessHomie",
    title: "MessHomie — Smart Mess Management & Shared Living App",
    description:
      "Manage meals, bazar, deposits and shared expenses with clear accounting. MessHomie simplifies shared living for households and communities in Bangladesh.",
    ...(siteUrl ? { url: siteUrl, images: ["/social-preview"] } : {}),
  },
  twitter: {
    card: "summary_large_image",
    title: "MessHomie — Smart Mess Management & Shared Living App",
    description:
      "Manage meals, bazar, deposits and shared expenses with clear accounting. MessHomie simplifies shared living for households and communities in Bangladesh.",
    ...(siteUrl ? { images: ["/social-preview"] } : {}),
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
