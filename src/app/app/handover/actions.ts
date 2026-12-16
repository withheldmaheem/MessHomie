"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { monthStartSchema } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
export async function createHandover(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({month_start:monthStartSchema,notes:z.string().trim().max(2000).optional()});
 const parsed=schema.safeParse({month_start:formData.get("month_start"),notes:formData.get("notes")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")return formError("Only the mess owner can prepare a handover.");
 const supabase=await createClient();const {error}=await supabase.rpc("create_monthly_manager_handover",{p_mess_id:mess.id,p_month_start:parsed.data.month_start,p_notes:parsed.data.notes??null});
 if(error)return formError("The handover could not be prepared. Confirm that the month is settled.");
 redirect("/app/handover?created=1");
}
export async function acceptHandover(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const id=z.string().uuid().safeParse(formData.get("report_id"));if(!id.success)return formError("The handover reference is invalid.");
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before accepting the handover.");
 const supabase=await createClient();const {error}=await supabase.rpc("accept_monthly_manager_handover",{p_report_id:id.data});
 if(error)return formError("The handover could not be accepted. Check that you are the incoming manager.");
 redirect("/app/handover?accepted=1");
}
