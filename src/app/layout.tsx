import type { Metadata } from "next";
import { DM_Sans, Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { cookies } from "next/headers";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", variable: "--font-dm-sans" });
const plusJakartaSans = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-plus-jakarta" });
const notoSansBengali = Noto_Sans_Bengali({ subsets: ["bengali"], display: "swap", variable: "--font-noto-sans-bengali" });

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
  const cookieStore = await cookies();
  const locale = cookieStore.get("messhub-locale")?.value === "bn" ? "bn" : "en";
  const initialTheme = cookieStore.get("messhub-theme")?.value === "dark" ? "dark" : "light";
  const themeBootstrap = `(function(){var saved=null;try{saved=localStorage.getItem("messhub-theme");}catch(e){}var cookie=document.cookie.match(/(?:^|; )messhub-theme=(dark|light)(?:;|$)/);var theme=saved==="dark"||saved==="light"?saved:cookie?cookie[1]:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=theme;})();`;
  return <html lang={locale} data-theme={initialTheme} suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head>
    <body className={`${dmSans.variable} ${plusJakartaSans.variable} ${notoSansBengali.variable}`}>
      <PwaRegister />
      <LocaleSwitcher initialLocale={locale} initialTheme={initialTheme} />
      {children}
    </body>
  </html>;
}
