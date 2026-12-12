"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";

const idSchema = z.string().uuid();

export async function markNotificationRead(formData: FormData) {
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) redirect("/app/notifications?error=invalid");
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id.data).eq("mess_id", mess.id).eq("user_id", user.id).is("read_at", null);
  if (error) redirect("/app/notifications?error=read");
  redirect("/app/notifications?updated=1");
}

export async function markAllNotificationsRead() {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("mess_id", mess.id).eq("user_id", user.id).is("read_at", null);
  if (error) redirect("/app/notifications?error=read-all");
  redirect("/app/notifications?updated=1");
}
