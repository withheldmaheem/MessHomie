"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { monthStartSchema } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const messNameSchema = z.object({ name: z.string().trim().min(2).max(80) });

export async function updateMessName(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=messNameSchema.safeParse({name:formData.get("name")});if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")return formError("Only the mess owner can change the mess name.");
 const supabase=await createClient();const {error}=await supabase.from("messes").update({name:parsed.data.name}).eq("id",mess.id);
 if(error)return formError("The mess name could not be updated. Please try again.");
 redirect("/app/owner?updated=1");
}
const schema = z.object({
  user_id: z.string().uuid(),
  role: z.enum(["first_manager", "second_manager"]),
  month_start: monthStartSchema,
  mode: z.enum(["direct", "after_vote"]),
});
export async function appointManager(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=schema.safeParse({user_id:formData.get("user_id"),role:formData.get("role"),month_start:formData.get("month_start"),mode:formData.get("mode")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")return formError("Only the mess owner can appoint managers.");
 const supabase=await createClient();const {error}=await supabase.rpc("appoint_monthly_manager",{p_mess_id:mess.id,p_month_start:parsed.data.month_start,p_appointee_user_id:parsed.data.user_id,p_role:parsed.data.role,p_appointment_mode:parsed.data.mode});
 if(error)return formError("The manager appointment could not be saved. Check eligibility and try again.");
 redirect("/app/owner?appointed=1");
}
const offboardSchema = z.object({
  user_id: z.string().uuid(),
  reason: z.string().trim().min(5).max(300),
});

export async function offboardMember(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=offboardSchema.safeParse({user_id:formData.get("user_id"),reason:formData.get("reason")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")return formError("Only the mess owner can offboard members.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 if(parsed.data.user_id===user.id)return {ok:false,fieldErrors:{user_id:"You cannot offboard your own owner account."},message:"Choose another member."};
 const {error}=await supabase.rpc("offboard_mess_member",{p_mess_id:mess.id,p_member_user_id:parsed.data.user_id,p_reason:parsed.data.reason});
 if(error)return formError("The member could not be offboarded. Please try again.");
 redirect("/app/owner?offboarded=1");
}
