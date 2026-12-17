"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { isoDateSchema } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
const requestSchema=z.object({starts_on:isoDateSchema,ends_on:isoDateSchema,reason:z.string().trim().max(500).optional()});
const reviewSchema=z.object({id:z.string().uuid(),decision:z.enum(["approved","rejected"])});
export async function submitLeaveRequest(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=requestSchema.safeParse({starts_on:formData.get("starts_on"),ends_on:formData.get("ends_on"),reason:formData.get("reason")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 if(parsed.data.ends_on<parsed.data.starts_on)return {ok:false,fieldErrors:{ends_on:"Last day must be on or after the first day."},message:"Please correct the leave date range."};
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before submitting leave.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("leave_requests").insert({mess_id:mess.id,user_id:user.id,...parsed.data,reason:parsed.data.reason??null});
 if(error)return formError("The leave request could not be submitted. Please try again.");
 redirect("/app/leave?saved=1");
}
export async function reviewLeaveRequest(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=reviewSchema.safeParse({id:formData.get("id"),decision:formData.get("decision")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can review leave requests.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("leave_requests").update({status:parsed.data.decision,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",parsed.data.id).eq("mess_id",mess.id).eq("status","pending").neq("user_id",user.id);
 if(error)return formError("The leave request could not be reviewed. It may have changed already.");
 redirect("/app/leave?reviewed=1");
}
