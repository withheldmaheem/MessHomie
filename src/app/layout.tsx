import type { Metadata } from "next";
import { DM_Sans, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import { Localized } from "@/components/localized";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { cookies } from "next/headers";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", variable: "--font-dm-sans" });
const plusJakartaSans = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-plus-jakarta" });

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://messhomie.vercel.app").replace(/\/$/, "");
const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: {
    default: "MessHomie — Smart Mess Management & Shared Living App",
    template: "%s | MessHomie",
  },
  description:
    "Manage meals, bazar, deposits and shared expenses with clear accounting. MessHomie simplifies shared living for households and communities in Bangladesh.",
  applicationName: "MessHomie",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { url: "/app-icon/192", sizes: "192x192", type: "image/png" },
      { url: "/app-icon/512", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/app-icon/180", sizes: "180x180", type: "image/png" }],
  },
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
  ...(googleVerification ? { verification: { google: googleVerification } } : {}),
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = (await cookies()).get("messhub-locale")?.value === "bn" ? "bn" : "en";
  return <html lang={locale}><body className={`${dmSans.variable} ${plusJakartaSans.variable}`}><PwaRegister /><LocaleSwitcher initialLocale={locale} /><Localized locale={locale}>{children}</Localized></body></html>;
}
