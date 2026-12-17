"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { monthStartSchema } from "@/lib/validation";
import { parseTakaToPaisa } from "@/lib/finance";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
const schema=z.object({month_start:monthStartSchema,category:z.string().trim().min(2).max(60),amount:z.string().min(1).max(18)});
export async function saveBudget(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=schema.safeParse({month_start:formData.get("month_start"),category:formData.get("category"),amount:formData.get("amount")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 let paisa:bigint;try{paisa=parseTakaToPaisa(parsed.data.amount)}catch{return {ok:false,fieldErrors:{amount:"Enter a valid amount in taka."},message:"Please correct the amount."};}
 if(paisa<=0n||paisa>9223372036854775807n)return {ok:false,fieldErrors:{amount:"Amount must be greater than zero and within the supported limit."},message:"Please correct the amount."};
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can save a budget.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("budgets").upsert({mess_id:mess.id,month_start:parsed.data.month_start,category:parsed.data.category,planned_amount_paisa:paisa.toString(),created_by:user.id},{onConflict:"mess_id,month_start,category"});
 if(error)return formError("The budget could not be saved. Please try again.");
 redirect("/app/budget?saved=1");
}
