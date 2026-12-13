"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { dhakaLocalDateTimeSchema } from "@/lib/validation";

const eventSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(3000).optional(),
  starts_at: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/),
  ends_at: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/).optional(),
  location: z.string().trim().max(180).optional(),
});
const rsvpSchema = z.object({
  event_id: z.string().uuid(),
  response: z.enum(["going", "maybe", "not_going"]),
});

function dhakaTimestamp(value: string) {
  return new Date(`${value}:00+06:00`).toISOString();
}

export async function createEvent(formData: FormData) {
  const parsed = eventSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    starts_at: formData.get("starts_at"),
    ends_at: formData.get("ends_at") || undefined,
    location: formData.get("location") || undefined,
  });
  if (!parsed.success) redirect("/app/events?error=invalid");
  const start = dhakaTimestamp(parsed.data.starts_at);
  const end = parsed.data.ends_at ? dhakaTimestamp(parsed.data.ends_at) : null;
  if (end && new Date(end).getTime() < new Date(start).getTime()) redirect("/app/events?error=range");
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("events").insert({
    mess_id: mess.id,
    created_by: user.id,
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    starts_at: start,
    ends_at: end,
    location: parsed.data.location ?? null,
  });
  if (error) redirect("/app/events?error=create");
  redirect("/app/events?saved=1");
}

export async function respondToEvent(formData: FormData) {
  const parsed = rsvpSchema.safeParse({
    event_id: formData.get("event_id"),
    response: formData.get("response"),
  });
  if (!parsed.success) redirect("/app/events?error=invalid-rsvp");
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("event_rsvps").upsert({
    mess_id: mess.id,
    event_id: parsed.data.event_id,
    user_id: user.id,
    response: parsed.data.response,
    updated_at: new Date().toISOString(),
  }, { onConflict: "event_id,user_id" });
  if (error) redirect("/app/events?error=rsvp");
  redirect("/app/events?responded=1");
}
