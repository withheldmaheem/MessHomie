import { LoadMoreLink } from "@/components/load-more-link";
import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { markAllNotificationsRead, markNotificationRead } from "./actions";
import { PushControls } from "./push-controls";

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ updated?: string; error?: string; before?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const params = await searchParams;
  let notificationQuery = supabase.from("notifications").select("id,kind,title,body,target_path,read_at,expires_at,created_at")
    .eq("mess_id", mess.id).order("created_at", { ascending: false });
  if (params.before) notificationQuery = notificationQuery.lt("created_at", params.before);
  const { data: notificationRows, error } = await notificationQuery.limit(101);
  if (error) throw new Error("Unable to load notifications");
  const notifications = (notificationRows ?? []).slice(0, 100);
  const hasMoreNotifications = (notificationRows ?? []).length > 100;
  const now = Date.now();
  const visible = (notifications ?? []).filter((item) => !item.expires_at || new Date(item.expires_at).getTime() > now);
  const unread = visible.filter((item) => !item.read_at);
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · INBOX</span><h1>Notifications</h1><p className="muted">Your personal activity inbox for this mess.</p></div><span className="module-icon large" aria-hidden="true">♢</span></div>
    <PushControls publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""}/>
    {params.updated && <PageNotice kind="success">Notification status updated.</PageNotice>}
    {params.error && <PageNotice kind="error">Could not update the notification.</PageNotice>}
    <section className="content-panel">
      <div className="panel-heading"><div><h2>Inbox</h2><p>{unread.length} unread · expired items are hidden</p></div>
        {unread.length > 0 && <ActionStateForm action={markAllNotificationsRead}><SubmitButton className="secondary-button" type="submit">Mark all as read</SubmitButton></ActionStateForm>}
      </div>
      {visible.length ? visible.map((item) => <article className={item.read_at ? "notification-item is-read" : "notification-item is-unread"} key={item.id}>
        <span className="notification-dot" aria-hidden="true"/>
        <div className="notification-content"><div className="notification-meta"><b>{item.title}</b><span>{new Date(item.created_at).toLocaleString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })}</span></div>
          {item.body && <p>{item.body}</p>}
          <div className="notification-actions">{item.target_path && item.target_path.startsWith("/") && <Link href={item.target_path}>Open related item →</Link>}
            {!item.read_at && <ActionStateForm action={markNotificationRead}><input type="hidden" name="id" value={item.id}/><SubmitButton className="text-action" type="submit">Mark as read</SubmitButton></ActionStateForm>}
          </div>
        </div>
      </article>) : <EmptyState title="Nothing here yet" description="You are all caught up. New mess activity will appear here." />}
      {hasMoreNotifications&&notifications.length>0&&<LoadMoreLink href={"/app/notifications?before="+encodeURIComponent(notifications[notifications.length-1].created_at)} label="Load older notifications"/>}
    </section>
  </div>;
}
