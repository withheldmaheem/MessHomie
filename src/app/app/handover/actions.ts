"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { monthStartSchema } from "@/lib/validation";
export async function createHandover(formData:FormData){
 const schema=z.object({month_start:monthStartSchema,notes:z.string().trim().max(2000).optional()});
 const parsed=schema.safeParse({month_start:formData.get("month_start"),notes:formData.get("notes")||undefined});
 if(!parsed.success)redirect("/app/handover?error=details");
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")redirect("/app/handover?error=forbidden");
 const supabase=await createClient();const {error}=await supabase.rpc("create_monthly_manager_handover",{p_mess_id:mess.id,p_month_start:parsed.data.month_start,p_notes:parsed.data.notes??null});
 if(error)redirect("/app/handover?error=create");redirect("/app/handover?created=1");
}
export async function acceptHandover(formData:FormData){
 const id=z.string().uuid().safeParse(formData.get("report_id"));if(!id.success)redirect("/app/handover?error=accept");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 const supabase=await createClient();const {error}=await supabase.rpc("accept_monthly_manager_handover",{p_report_id:id.data});
 if(error)redirect("/app/handover?error=accept");redirect("/app/handover?accepted=1");
}
