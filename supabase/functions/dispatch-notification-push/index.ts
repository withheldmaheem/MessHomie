import { extractBearerToken } from "./auth.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import webpush from "npm:web-push@3.6.7";

const allowedOrigin = Deno.env.get("APP_ORIGIN");
const cors = {
  "Access-Control-Allow-Origin": allowedOrigin ?? "null",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!allowedOrigin || (request.headers.get("origin") && request.headers.get("origin") !== allowedOrigin)) return json({ error: "Not allowed" }, 403);
  const authorization = request.headers.get("authorization") ?? "";
  const token = extractBearerToken(authorization);
  if (!token) return json({ error: "Authentication required" }, 401);

  let body: { notification_id?: string };
  try { body = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
  if (!body.notification_id || !/^[0-9a-f-]{36}$/i.test(body.notification_id)) return json({ error: "Invalid notification" }, 400);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT");
  if (!url || !anonKey || !serviceKey || !publicKey || !privateKey || !subject) return json({ error: "Push delivery is not configured" }, 503);

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } }, auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser(token);
  if (authError || !user) return json({ error: "Invalid session" }, 401);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: notification, error: notificationError } = await admin.from("notifications")
    .select("id,mess_id,user_id,title,body,target_path").eq("id", body.notification_id).maybeSingle();
  if (notificationError || !notification) return json({ error: "Notification not found" }, 404);
  const { data: membership } = await admin.from("mess_memberships").select("role,status")
    .eq("mess_id", notification.mess_id).eq("user_id", user.id).maybeSingle();
  const { data: recipientMembership } = await admin.from("mess_memberships").select("user_id,status")
    .eq("mess_id", notification.mess_id).eq("user_id", notification.user_id).eq("status", "active").maybeSingle();
  const monthStart = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).format(new Date()) + "-01";
  const { data: currentAppointment } = await admin.from("manager_appointments").select("id")
    .eq("mess_id", notification.mess_id).eq("appointee_user_id", user.id).eq("month_start", monthStart).maybeSingle();
  const isCurrentManager = Boolean(currentAppointment);
  if (!membership || membership.status !== "active" || !recipientMembership ||
      (notification.user_id !== user.id && membership.role !== "owner" && !isCurrentManager)) {
    return json({ error: "Not allowed to dispatch this notification" }, 403);
  }

  const { data: claimed, error: claimError } = await admin.rpc("claim_notification_push", { p_notification_id: notification.id });
  if (claimError) return json({ error: "Unable to claim notification for push delivery" }, 500);
  if (!claimed) return json({ sent: 0, stale: 0, failed: 0, already_claimed: true });
  const releaseClaim = async (dispatched: boolean) => {
    await admin.from("notifications").update({
      push_claimed_at: null,
      push_dispatched_at: dispatched ? new Date().toISOString() : null,
    }).eq("id", notification.id);
  };
  const { data: subscriptions, error: subscriptionError } = await admin.from("push_subscriptions")
    .select("id,endpoint,p256dh,auth_secret").eq("mess_id", notification.mess_id).eq("user_id", notification.user_id);
  if (subscriptionError) { await releaseClaim(false); return json({ error: "Unable to load device subscriptions" }, 500); }
  if (!subscriptions?.length) { await releaseClaim(true); return json({ sent: 0, stale: 0, failed: 0 }); }

  const { data: attempts, error: attemptsError } = await admin.from("push_delivery_attempts")
    .select("subscription_id,status,attempts").eq("notification_id", notification.id);
  if (attemptsError) { await releaseClaim(false); return json({ error: "Unable to load device delivery state" }, 500); }
  const deliveredIds = new Set((attempts ?? []).filter(x => x.status === "delivered").map(x => x.subscription_id));

  webpush.setVapidDetails(subject, publicKey, privateKey);
  const payload = JSON.stringify({
    title: notification.title,
    body: notification.body ?? "You have a new MessHomie update.",
    url: notification.target_path?.startsWith("/") && !notification.target_path.startsWith("//") ? notification.target_path : "/app/notifications",
    tag: notification.id,
  });
  let sent = 0;
  let stale = 0;
  let failed = 0;
  for (const subscription of subscriptions) {
    if (deliveredIds.has(subscription.id)) continue;
    const previous = (attempts ?? []).find(x => x.subscription_id === subscription.id);
    try {
      await webpush.sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth_secret },
      }, payload, { TTL: 60, urgency: "normal" });
      sent++;
      await admin.from("push_delivery_attempts").upsert({
        notification_id: notification.id,
        subscription_id: subscription.id,
        status: "delivered",
        attempts: (previous?.attempts ?? 0) + 1,
        last_error: null,
        updated_at: new Date().toISOString(),
      }, { onConflict: "notification_id,subscription_id" });
    } catch (error) {
      const statusCode = (error as { statusCode?: number }).statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await admin.from("push_subscriptions").delete().eq("id", subscription.id);
        stale++;
        continue;
      }
      failed++;
      const message = error instanceof Error ? error.message.slice(0, 300) : "Push delivery failed";
      await admin.from("push_delivery_attempts").upsert({
        notification_id: notification.id,
        subscription_id: subscription.id,
        status: "failed",
        attempts: (previous?.attempts ?? 0) + 1,
        last_error: message,
        updated_at: new Date().toISOString(),
      }, { onConflict: "notification_id,subscription_id" });
    }
  }
  await releaseClaim(failed === 0);
  return json({ sent, stale, failed });
});
