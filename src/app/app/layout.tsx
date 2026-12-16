import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace-shell";
import { Localized } from "@/components/localized";
import { cookies } from "next/headers";
import { NotificationLive } from "@/components/notification-live";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";

export const metadata: Metadata = {
  title: "Overview",
  description: "Your private MessHomie dashboard for meals, shared expenses, member updates and mess operations.",
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false, noarchive: true },
  },
};

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [mess, supabase, cookieStore] = await Promise.all([getCurrentMess(), createClient(), cookies()]);
  const locale = cookieStore.get("messhub-locale")?.value === "bn" ? "bn" : "en";
  const { data: { user } } = await supabase.auth.getUser();
  return <Localized locale={locale}><WorkspaceShell role={mess?.role ?? "member"}>
    {mess && user && <NotificationLive messId={mess.id} userId={user.id} />}
    {children}
  </WorkspaceShell></Localized>;
}
