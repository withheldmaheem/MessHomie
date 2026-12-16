"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { dhakaLocalDateTimeSchema, dhakaLocalDateTimeToIso } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const eventSchema = z.object({ title: z.string().trim().min(3).max(120), description: z.string().trim().max(3000).optional(), starts_at: dhakaLocalDateTimeSchema, ends_at: dhakaLocalDateTimeSchema.optional(), location: z.string().trim().max(180).optional() });
const rsvpSchema = z.object({ event_id: z.string().uuid(), response: z.enum(["going", "maybe", "not_going"]) });

export async function createEvent(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const parsed = eventSchema.safeParse({ title: formData.get("title"), description: formData.get("description") || undefined, starts_at: formData.get("starts_at"), ends_at: formData.get("ends_at") || undefined, location: formData.get("location") || undefined });
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const start = dhakaLocalDateTimeToIso(parsed.data.starts_at);
  const end = parsed.data.ends_at ? dhakaLocalDateTimeToIso(parsed.data.ends_at) : null;
  if (!start || (parsed.data.ends_at && !end)) return { ok: false, fieldErrors: { starts_at: "Enter a valid Dhaka date and time.", ends_at: "Enter a valid Dhaka date and time." }, message: "Please check the event dates." };
  if (end && new Date(end).getTime() < new Date(start).getTime()) return { ok: false, fieldErrors: { ends_at: "End time must be after the start time." }, message: "Please correct the event time range." };
  const mess = await getCurrentMess();
  if (!mess) return formError("Select an active mess before creating an event.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("events").insert({ mess_id: mess.id, created_by: user.id, title: parsed.data.title, description: parsed.data.description ?? null, starts_at: start, ends_at: end, location: parsed.data.location ?? null });
  if (error) return formError("The event could not be saved. Please try again.");
  redirect("/app/events?saved=1");
}

export async function respondToEvent(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=rsvpSchema.safeParse({event_id:formData.get("event_id"),response:formData.get("response")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before saving your RSVP.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("event_rsvps").upsert({mess_id:mess.id,event_id:parsed.data.event_id,user_id:user.id,response:parsed.data.response,updated_at:new Date().toISOString()},{onConflict:"event_id,user_id"});
 if(error)return formError("Your RSVP could not be saved. Please try again.");
 redirect("/app/events?responded=1");
}
