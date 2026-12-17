"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
function monthDhaka(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit"}).format(new Date());return p+"-01";}
export async function nominateManager(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({nominee_user_id:z.string().uuid(),recommendation:z.string().trim().max(500).optional()});
 const parsed=schema.safeParse({nominee_user_id:formData.get("nominee_user_id"),recommendation:formData.get("recommendation")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before submitting a nomination.");
 const supabase=await createClient();
 const {error}=await supabase.rpc("submit_manager_nomination",{p_mess_id:mess.id,p_month_start:monthDhaka(),p_nominee_user_id:parsed.data.nominee_user_id,p_recommendation:parsed.data.recommendation??null});
 if(error)return formError("The nomination could not be submitted. Check eligibility and try again.");
 redirect("/app/governance?saved=1");
}
export async function voteManager(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const nominee=z.string().uuid().safeParse(formData.get("nominee_user_id"));if(!nominee.success)return {ok:false,fieldErrors:{nominee_user_id:"Choose a valid nominee."},message:"Please select a candidate."};
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before voting.");
 const supabase=await createClient();const {error}=await supabase.rpc("cast_manager_advisory_vote",{p_mess_id:mess.id,p_month_start:monthDhaka(),p_nominee_user_id:nominee.data});
 if(error)return formError("Your advisory vote could not be saved. Please try again.");
 redirect("/app/governance?voted=1");
}
