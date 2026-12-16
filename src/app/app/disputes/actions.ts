"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const openSchema = z.object({ subject: z.string().trim().min(4).max(160), details: z.string().trim().min(10).max(5000), related_entity_type: z.string().trim().max(40).optional(), related_entity_id: z.string().trim().max(100).optional() });
const resolveSchema = z.object({ id: z.string().uuid(), status: z.enum(["under_review", "resolved", "dismissed"]), resolution: z.string().trim().min(3).max(2000) });

export async function openDispute(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const parsed = openSchema.safeParse({ subject: formData.get("subject"), details: formData.get("details"), related_entity_type: formData.get("related_entity_type") || undefined, related_entity_id: formData.get("related_entity_id") || undefined });
  if (!parsed.success) return zodFieldErrors(parsed.error);
  const mess = await getCurrentMess(); if (!mess) return formError("Select an active mess before opening a dispute.");
  const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("disputes").insert({ mess_id: mess.id, opened_by: user.id, ...parsed.data, related_entity_type: parsed.data.related_entity_type ?? null, related_entity_id: parsed.data.related_entity_id ?? null });
  if (error) return formError("Your dispute could not be submitted. Please try again.");
  redirect("/app/disputes?saved=1");
}

export async function reviewDispute(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=resolveSchema.safeParse({id:formData.get("id"),status:formData.get("status"),resolution:formData.get("resolution")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can review disputes.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const final=["resolved","dismissed"].includes(parsed.data.status);
 const {error}=await supabase.from("disputes").update({status:parsed.data.status,resolution:parsed.data.resolution,resolved_by:user.id,resolved_at:final?new Date().toISOString():null}).eq("id",parsed.data.id).eq("mess_id",mess.id);
 if(error)return formError("The dispute review could not be saved. Please try again.");
 redirect("/app/disputes?reviewed=1");
}
