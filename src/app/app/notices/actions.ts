"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
const schema=z.object({title:z.string().trim().min(2).max(120),body:z.string().trim().min(2).max(5000),priority:z.enum(["normal","important","urgent"])});
export async function publishNotice(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=schema.safeParse({title:formData.get("title"),body:formData.get("body"),priority:formData.get("priority")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can publish notices.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("notices").insert({mess_id:mess.id,published_by:user.id,...parsed.data});
 if(error)return formError("The notice could not be published. Please try again.");
 redirect("/app/notices?saved=1");
}

export async function acknowledgeNotice(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const id=z.string().uuid().safeParse(formData.get("notice_id"));if(!id.success)return formError("The notice reference is invalid.");
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before acknowledging notices.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("notice_acknowledgements").insert({mess_id:mess.id,notice_id:id.data,user_id:user.id});
 if(error)return formError("The notice could not be acknowledged. It may already be acknowledged.");
 redirect("/app/notices?acknowledged=1");
}
