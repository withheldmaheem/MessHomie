"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { isoDateSchema, isoTimeSchema } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const mealSchema=z.object({meal_date:isoDateSchema,slot:z.enum(["breakfast","lunch","dinner"]),units:z.coerce.number().int().min(0).max(5000),note:z.string().trim().max(200).optional()});
const guestSchema=z.object({guest_name:z.string().trim().min(1).max(100),guest_count:z.coerce.number().int().min(1).max(20),meal_date:isoDateSchema,slot:z.enum(["breakfast","lunch","dinner"]),units:z.coerce.number().int().min(0).max(5000),note:z.string().trim().max(200).optional()});
export async function saveMeal(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=mealSchema.safeParse({meal_date:formData.get("meal_date"),slot:formData.get("slot"),units:formData.get("units"),note:formData.get("note")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before recording a meal.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.rpc("save_meal_entry",{p_mess_id:mess.id,p_meal_date:parsed.data.meal_date,p_slot:parsed.data.slot,p_units_milli:parsed.data.units,p_note:parsed.data.note??null});
 if(error)return formError("The meal entry could not be saved. Please try again.");
 redirect("/app/meals?saved=1");
}
export async function submitGuestMeal(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=guestSchema.safeParse({guest_name:formData.get("guest_name"),guest_count:formData.get("guest_count"),meal_date:formData.get("meal_date"),slot:formData.get("slot"),units:formData.get("units"),note:formData.get("note")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before recording a guest meal.");
 const supabase=await createClient();const {error}=await supabase.rpc("submit_guest_meal",{p_mess_id:mess.id,p_guest_name:parsed.data.guest_name,p_guest_count:parsed.data.guest_count,p_meal_date:parsed.data.meal_date,p_slot:parsed.data.slot,p_units_per_guest_milli:parsed.data.units,p_note:parsed.data.note??null});
 if(error)return formError("The guest meal could not be submitted. Please try again.");
 redirect("/app/meals?guestSaved=1");
}
export async function requestMealCorrection(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({meal_entry_id:z.string().uuid(),units:z.coerce.number().int().min(0).max(5000),reason:z.string().trim().min(5).max(500)});
 const parsed=schema.safeParse({meal_entry_id:formData.get("meal_entry_id"),units:formData.get("units"),reason:formData.get("reason")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.rpc("request_meal_correction",{p_meal_entry_id:parsed.data.meal_entry_id,p_requested_units_milli:parsed.data.units,p_reason:parsed.data.reason});
 if(error)return formError("The correction request could not be submitted. Please try again.");
 redirect("/app/meals?correctionSaved=1");
}
export async function reviewMealCorrection(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({request_id:z.string().uuid(),decision:z.enum(["approve","reject"]),note:z.string().trim().max(500).optional()});
 const parsed=schema.safeParse({request_id:formData.get("request_id"),decision:formData.get("decision"),note:formData.get("note")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.rpc("review_meal_correction",{p_request_id:parsed.data.request_id,p_approve:parsed.data.decision==="approve",p_note:parsed.data.note??null});
 if(error)return formError("The meal correction could not be reviewed. Please try again.");
 redirect("/app/meals?reviewed=1");
}

const patternSchema=z.object({name:z.string().trim().min(2).max(80),breakfast:z.boolean(),lunch:z.boolean(),dinner:z.boolean(),is_default:z.boolean()});
export async function createMealPattern(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=patternSchema.safeParse({name:formData.get("name"),breakfast:formData.get("breakfast")==="on",lunch:formData.get("lunch")==="on",dinner:formData.get("dinner")==="on",is_default:formData.get("is_default")==="on"});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 if(!parsed.data.breakfast&&!parsed.data.lunch&&!parsed.data.dinner)return {ok:false,fieldErrors:{breakfast:"Select at least one meal slot."},message:"A meal pattern must include at least one meal slot."};
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can create meal patterns.");
 const supabase=await createClient();const {error}=await supabase.rpc("create_meal_pattern",{p_mess_id:mess.id,p_name:parsed.data.name,p_breakfast:parsed.data.breakfast,p_lunch:parsed.data.lunch,p_dinner:parsed.data.dinner,p_is_default:parsed.data.is_default});
 if(error)return formError("The meal pattern could not be created. Please try again.");
 redirect("/app/meals?patternSaved=1");
}
export async function saveMealPatternRule(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({pattern_id:z.string().uuid(),weekday:z.coerce.number().int().min(0).max(6),slot:z.enum(["breakfast","lunch","dinner"]),units:z.coerce.number().int().min(0).max(5000)});
 const parsed=schema.safeParse({pattern_id:formData.get("pattern_id"),weekday:formData.get("weekday"),slot:formData.get("slot"),units:formData.get("units")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before editing meal patterns.");
 const supabase=await createClient();const {error}=await supabase.rpc("save_meal_pattern_rule",{p_mess_id:mess.id,p_pattern_id:parsed.data.pattern_id,p_weekday:parsed.data.weekday,p_slot:parsed.data.slot,p_units_milli:parsed.data.units});
 if(error)return formError("The weekly meal rule could not be saved.");
 redirect("/app/meals?patternSaved=1");
}
export async function assignMealPattern(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({pattern_id:z.string().uuid(),user_id:z.string().uuid(),start_date:isoDateSchema,end_date:isoDateSchema.optional()});
 const parsed=schema.safeParse({pattern_id:formData.get("pattern_id"),user_id:formData.get("user_id"),start_date:formData.get("start_date"),end_date:formData.get("end_date")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 if(parsed.data.end_date&&parsed.data.end_date<parsed.data.start_date)return {ok:false,fieldErrors:{end_date:"End date must be on or after the start date."},message:"Please correct the assignment date range."};
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before assigning a pattern.");
 const supabase=await createClient();const {error}=await supabase.rpc("assign_meal_pattern",{p_mess_id:mess.id,p_user_id:parsed.data.user_id,p_pattern_id:parsed.data.pattern_id,p_start_date:parsed.data.start_date,p_end_date:parsed.data.end_date??null});
 if(error)return formError("The meal pattern could not be assigned.");
 redirect("/app/meals?patternSaved=1");
}
export async function applyMealPattern(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({meal_date:isoDateSchema});
 const parsed=schema.safeParse({meal_date:formData.get("meal_date")});if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before applying a meal pattern.");
 const supabase=await createClient();const {error}=await supabase.rpc("apply_meal_pattern",{p_mess_id:mess.id,p_meal_date:parsed.data.meal_date});
 if(error)return formError("The meal pattern could not be applied for this date.");
 redirect("/app/meals?patternApplied=1");
}
export async function updateMealSettings(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({cutoff:z.coerce.number().int().min(0).max(1440),breakfast_at:isoTimeSchema,lunch_at:isoTimeSchema,dinner_at:isoTimeSchema});
 const parsed=schema.safeParse({cutoff:formData.get("cutoff"),breakfast_at:formData.get("breakfast_at"),lunch_at:formData.get("lunch_at"),dinner_at:formData.get("dinner_at")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can change meal settings.");
 const supabase=await createClient();const {error}=await supabase.rpc("update_mess_meal_settings",{p_mess_id:mess.id,p_default_breakfast:formData.get("default_breakfast")==="on",p_default_lunch:formData.get("default_lunch")==="on",p_default_dinner:formData.get("default_dinner")==="on",p_cutoff_minutes:parsed.data.cutoff,p_breakfast_at:parsed.data.breakfast_at,p_lunch_at:parsed.data.lunch_at,p_dinner_at:parsed.data.dinner_at});
 if(error)return formError("Meal settings could not be saved. Please try again.");
 redirect("/app/meals?patternSaved=1");
}
