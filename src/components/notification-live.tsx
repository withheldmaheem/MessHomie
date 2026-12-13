"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type IncomingNotification = {
  id: string;
  kind: string;
  user_id: string;
  title: string;
  body: string | null;
  target_path: string | null;
};

function safeNotificationPath(path: string | null) {
  return path?.startsWith("/") && !path.startsWith("//") ? path : "/app/notifications";
}

export function NotificationLive({ messId, userId }: { messId: string; userId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    if (!messId || !userId) return;
    const supabase = createClient();
    const channel = supabase
      .channel("messhub-notifications:" + messId + ":" + userId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: "mess_id=eq." + messId,
      }, (payload) => {
        const notification = payload.new as IncomingNotification;
        if (notification.user_id !== userId) return;

        // Refresh server-rendered notification data only while the inbox is open.
        // The outbox scheduler owns push delivery; browsers must not dispatch it.
        if (pathnameRef.current === "/app/notifications") router.refresh();

        if (notification.kind === "push_test" || document.visibilityState === "visible") return;
        if (!("Notification" in window) || Notification.permission !== "granted") return;

        const target = safeNotificationPath(notification.target_path);
        void navigator.serviceWorker.ready.then((registration) =>
          registration.showNotification(notification.title, {
            body: notification.body ?? "You have a new MessHomie update.",
            tag: notification.id,
            data: { url: target },
          })
        ).catch(() => undefined);
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [messId, userId, router]);

  return null;
}
