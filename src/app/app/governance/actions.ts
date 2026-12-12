"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
function monthDhaka(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit"}).format(new Date());return p+"-01";}
export async function nominateManager(formData:FormData){
 const schema=z.object({nominee_user_id:z.string().uuid(),recommendation:z.string().trim().max(500).optional()});
 const parsed=schema.safeParse({nominee_user_id:formData.get("nominee_user_id"),recommendation:formData.get("recommendation")||undefined});
 if(!parsed.success)redirect("/app/governance?error=nomination");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();
 const {error}=await supabase.rpc("submit_manager_nomination",{p_mess_id:mess.id,p_month_start:monthDhaka(),p_nominee_user_id:parsed.data.nominee_user_id,p_recommendation:parsed.data.recommendation??null});
 if(error)redirect("/app/governance?error=nomination");redirect("/app/governance?saved=1");
}
export async function voteManager(formData:FormData){
 const nominee=z.string().uuid().safeParse(formData.get("nominee_user_id"));if(!nominee.success)redirect("/app/governance?error=vote");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();
 const {error}=await supabase.rpc("cast_manager_advisory_vote",{p_mess_id:mess.id,p_month_start:monthDhaka(),p_nominee_user_id:nominee.data});
 if(error)redirect("/app/governance?error=vote");redirect("/app/governance?voted=1");
}
