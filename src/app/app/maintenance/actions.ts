"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
const createSchema=z.object({title:z.string().trim().min(3).max(140),description:z.string().trim().max(3000).optional(),category:z.string().trim().min(2).max(40),priority:z.enum(["low","normal","high","urgent"])});
const updateSchema=z.object({id:z.string().uuid(),status:z.enum(["open","in_progress","blocked","resolved","closed"])});
export async function createMaintenanceTicket(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=createSchema.safeParse({title:formData.get("title"),description:formData.get("description")||undefined,category:formData.get("category"),priority:formData.get("priority")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before submitting a request.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("maintenance_tickets").insert({mess_id:mess.id,reported_by:user.id,...parsed.data,description:parsed.data.description??null});
 if(error)return formError("Your maintenance request could not be submitted. Please try again.");
 redirect("/app/maintenance?saved=1");
}
export async function updateMaintenanceTicket(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=updateSchema.safeParse({id:formData.get("id"),status:formData.get("status")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can update request status.");
 const supabase=await createClient();const {error}=await supabase.from("maintenance_tickets").update({status:parsed.data.status,resolved_at:["resolved","closed"].includes(parsed.data.status)?new Date().toISOString():null}).eq("id",parsed.data.id).eq("mess_id",mess.id);
 if(error)return formError("The maintenance request status could not be updated.");
 redirect("/app/maintenance?updated=1");
}
