"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";

const mealSchema=z.object({meal_date:z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/),slot:z.enum(["breakfast","lunch","dinner"]),units:z.coerce.number().int().min(0).max(5000),note:z.string().trim().max(200).optional()});
const guestSchema=z.object({guest_name:z.string().trim().min(1).max(100),guest_count:z.coerce.number().int().min(1).max(20),meal_date:z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/),slot:z.enum(["breakfast","lunch","dinner"]),units:z.coerce.number().int().min(0).max(5000),note:z.string().trim().max(200).optional()});
export async function saveMeal(formData:FormData){
 const parsed=mealSchema.safeParse({meal_date:formData.get("meal_date"),slot:formData.get("slot"),units:formData.get("units"),note:formData.get("note")||undefined});
 if(!parsed.success)redirect("/app/meals?error=invalid-entry");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.rpc("save_meal_entry",{p_mess_id:mess.id,p_meal_date:parsed.data.meal_date,p_slot:parsed.data.slot,p_units_milli:parsed.data.units,p_note:parsed.data.note??null});
 if(error)redirect("/app/meals?error=save-failed");redirect("/app/meals?saved=1");
}
export async function submitGuestMeal(formData:FormData){
 const parsed=guestSchema.safeParse({guest_name:formData.get("guest_name"),guest_count:formData.get("guest_count"),meal_date:formData.get("meal_date"),slot:formData.get("slot"),units:formData.get("units"),note:formData.get("note")||undefined});
 if(!parsed.success)redirect("/app/meals?error=invalid-guest");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 const supabase=await createClient();const {error}=await supabase.rpc("submit_guest_meal",{p_mess_id:mess.id,p_guest_name:parsed.data.guest_name,p_guest_count:parsed.data.guest_count,p_meal_date:parsed.data.meal_date,p_slot:parsed.data.slot,p_units_per_guest_milli:parsed.data.units,p_note:parsed.data.note??null});
 if(error)redirect("/app/meals?error=guest-failed");redirect("/app/meals?guestSaved=1");
}
export async function requestMealCorrection(formData:FormData){
 const schema=z.object({meal_entry_id:z.string().uuid(),units:z.coerce.number().int().min(0).max(5000),reason:z.string().trim().min(5).max(500)});
 const parsed=schema.safeParse({meal_entry_id:formData.get("meal_entry_id"),units:formData.get("units"),reason:formData.get("reason")});
 if(!parsed.success)redirect("/app/meals?error=correction-invalid");
 const supabase=await createClient();const {error}=await supabase.rpc("request_meal_correction",{p_meal_entry_id:parsed.data.meal_entry_id,p_requested_units_milli:parsed.data.units,p_reason:parsed.data.reason});
 if(error)redirect("/app/meals?error=correction-failed");redirect("/app/meals?correctionSaved=1");
}
export async function reviewMealCorrection(formData:FormData){
 const schema=z.object({request_id:z.string().uuid(),decision:z.enum(["approve","reject"]),note:z.string().trim().max(500).optional()});
 const parsed=schema.safeParse({request_id:formData.get("request_id"),decision:formData.get("decision"),note:formData.get("note")||undefined});
 if(!parsed.success)redirect("/app/meals?error=review-invalid");
 const supabase=await createClient();const {error}=await supabase.rpc("review_meal_correction",{p_request_id:parsed.data.request_id,p_approve:parsed.data.decision==="approve",p_note:parsed.data.note??null});
 if(error)redirect("/app/meals?error=review-failed");redirect("/app/meals?reviewed=1");
}
