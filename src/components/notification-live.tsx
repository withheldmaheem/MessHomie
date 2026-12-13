"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type IncomingNotification = {
  id: string;
  kind: string;
  user_id: string;
  title: string;
  body: string | null;
  target_path: string | null;
};

export function NotificationLive({ messId, userId }: { messId: string; userId: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!messId || !userId) return;
    const supabase = createClient();
    const channel = supabase.channel("messhub-notifications:" + messId + ":" + userId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: "mess_id=eq." + messId,
      }, (payload) => {
        const notification = payload.new as IncomingNotification;
        if (notification.user_id !== userId) return;
        router.refresh();
        if (notification.kind === "push_test") return;
        void (async () => {
          const { data, error } = await supabase.functions.invoke("dispatch-notification-push", {
            body: { notification_id: notification.id },
          });
          if ((error || !data?.sent) && document.visibilityState !== "visible" &&
              "Notification" in window && Notification.permission === "granted") {
            const target = notification.target_path?.startsWith("/") && !notification.target_path.startsWith("//")
              ? notification.target_path : "/app/notifications";
            void navigator.serviceWorker.ready.then((registration) =>
              registration.showNotification(notification.title, {
                body: notification.body ?? "You have a new MessHub update.",
                tag: notification.id,
                data: { url: target },
              })
            ).catch(() => undefined);
          }
        })();
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [messId, userId, router]);
  return null;
}
