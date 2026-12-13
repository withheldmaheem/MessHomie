import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import webpush from "npm:web-push@3.6.7";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT");
  if (!url || !serviceKey) return json({ error: "Outbox service is not configured" }, 503);
  if (request.headers.get("authorization") !== "Bearer " + serviceKey) {
    return json({ error: "Service authorization required" }, 401);
  }

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const dueBills = await admin.rpc("enqueue_due_bill_notifications");
  if (dueBills.error) return json({ error: "Unable to enqueue due bill notifications" }, 500);
  const billNotifications = Number(dueBills.data ?? 0);
  if (!publicKey || !privateKey || !subject) return json({ error: "Push delivery is not configured", billNotifications }, 503);
  const now = new Date();
  const staleClaim = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
  const readRetentionCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  // Read notifications are retained for 24 hours after being read.
  await admin.from("notifications").delete()
    .not("read_at", "is", null).lt("read_at", readRetentionCutoff);

  const { data: pending, error } = await admin.from("notifications")
    .select("id,mess_id,user_id,title,body,target_path")
    .is("push_dispatched_at", null)
    .or("push_claimed_at.is.null,push_claimed_at.lt." + staleClaim)
    .gt("expires_at", now.toISOString())
    .order("created_at", { ascending: true })
    .limit(50);
  if (error) return json({ error: "Unable to load notification outbox" }, 500);

  webpush.setVapidDetails(subject, publicKey, privateKey);
  let claimed = 0;
  let sent = 0;
  let stale = 0;
  let failed = 0;
  let skipped = 0;

  for (const notification of pending ?? []) {
    const claim = await admin.rpc("claim_notification_push", { p_notification_id: notification.id });
    if (claim.error || !claim.data) { skipped++; continue; }
    claimed++;

    const { data: membership } = await admin.from("mess_memberships").select("user_id")
      .eq("mess_id", notification.mess_id).eq("user_id", notification.user_id).eq("status", "active").maybeSingle();
    if (!membership) {
      await admin.from("notifications").update({ push_claimed_at: null, push_dispatched_at: now.toISOString() }).eq("id", notification.id);
      skipped++;
      continue;
    }

    const { data: subscriptions, error: subscriptionError } = await admin.from("push_subscriptions")
      .select("id,endpoint,p256dh,auth_secret").eq("mess_id", notification.mess_id).eq("user_id", notification.user_id);
    if (subscriptionError) {
      await admin.from("notifications").update({ push_claimed_at: null }).eq("id", notification.id);
      failed++;
      continue;
    }
    if (!subscriptions?.length) {
      await admin.from("notifications").update({ push_claimed_at: null, push_dispatched_at: now.toISOString() }).eq("id", notification.id);
      skipped++;
      continue;
    }

    const { data: previousAttempts, error: attemptsError } = await admin.from("push_delivery_attempts")
      .select("subscription_id,status,attempts")
      .eq("notification_id", notification.id);
    if (attemptsError) {
      await admin.from("notifications").update({ push_claimed_at: null }).eq("id", notification.id);
      failed++;
      continue;
    }
    const deliveredIds = new Set((previousAttempts ?? []).filter(x => x.status === "delivered").map(x => x.subscription_id));

    const target = notification.target_path?.startsWith("/") && !notification.target_path.startsWith("//")
      ? notification.target_path : "/app/notifications";
    const payload = JSON.stringify({
      title: notification.title,
      body: notification.body ?? "You have a new MessHomie update.",
      url: target,
      tag: notification.id,
    });
    let notificationFailed = false;
    for (const subscription of subscriptions) {
      if (deliveredIds.has(subscription.id)) continue;
      const previous = (previousAttempts ?? []).find(x => x.subscription_id === subscription.id);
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
      } catch (pushError) {
        const statusCode = (pushError as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await admin.from("push_subscriptions").delete().eq("id", subscription.id);
          stale++;
          continue;
        }
        notificationFailed = true;
        failed++;
        const message = pushError instanceof Error ? pushError.message.slice(0, 300) : "Push delivery failed";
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

    // A notification remains retryable until every still-valid device has delivered.
    await admin.from("notifications").update({
      push_claimed_at: null,
      push_dispatched_at: notificationFailed ? null : new Date().toISOString(),
    }).eq("id", notification.id);
  }

  return json({ claimed, sent, stale, failed, skipped, billNotifications });
});
