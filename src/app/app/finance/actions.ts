"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { parseTakaToPaisa } from "@/lib/finance";
import { isoDateSchema, monthStartSchema } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const accountSchema=z.object({name:z.string().trim().min(2).max(60),kind:z.enum(["cash","bank","mobile_wallet"]),is_reserve:z.enum(["yes","no"])});
const expenseSchema=z.object({account_id:z.string().uuid(),amount:z.string().min(1).max(18),category:z.string().trim().min(2).max(50),description:z.string().trim().min(2).max(240),incurred_on:isoDateSchema,split_policy:z.enum(["equal","meal_weighted","custom"])});
const depositSchema=z.object({account_id:z.string().uuid(),amount:z.string().min(1).max(18),received_on:isoDateSchema,reference:z.string().trim().max(100).optional()});
function amount(value:string){const parsed=parseTakaToPaisa(value);if(parsed<=0n||parsed>9223372036854775807n)throw new RangeError("Amount is outside supported range");return parsed.toString();}
export async function createAccount(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=accountSchema.safeParse({name:formData.get("name"),kind:formData.get("kind"),is_reserve:formData.get("is_reserve")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before creating an account.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.rpc("create_mess_account",{p_mess_id:mess.id,p_name:parsed.data.name,p_kind:parsed.data.kind,p_is_reserve:parsed.data.is_reserve==="yes"});
 if(error)return formError("The account could not be created. Please try again.");
 redirect("/app/finance?saved=1");
}
export async function submitExpense(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=expenseSchema.safeParse({account_id:formData.get("account_id"),amount:formData.get("amount"),category:formData.get("category"),description:formData.get("description"),incurred_on:formData.get("incurred_on"),split_policy:formData.get("split_policy")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before submitting an expense.");
 let paisa:string;try{paisa=amount(parsed.data.amount)}catch{return {ok:false,fieldErrors:{amount:"Enter a valid positive amount in taka."},message:"Please correct the amount."};}
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 if(parsed.data.split_policy==="custom"){const {error:featureError}=await supabase.from("expense_custom_weights").select("expense_id").eq("mess_id",mess.id).limit(1);if(featureError)return formError("Custom allocation is unavailable until the database update is applied.");}
 const {error}=await supabase.from("expenses").insert({mess_id:mess.id,account_id:parsed.data.account_id,amount_paisa:paisa,category:parsed.data.category,description:parsed.data.description,incurred_on:parsed.data.incurred_on,split_policy:parsed.data.split_policy,submitted_by:user.id});
 if(error)return formError("The expense could not be submitted. Please try again.");
 redirect("/app/finance?saved=1");
}
export async function saveExpenseCustomWeights(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const id=formData.get("id");if(typeof id!=="string"||!z.string().uuid().safeParse(id).success)return formError("The expense reference is invalid.");
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can configure allocation weights.");
 const weights:{user_id:string;weight_milli:number}[]=[];
 for(const [key,value] of formData.entries()){
  if(!key.startsWith("weight_")||typeof value!=="string"||!value.trim())continue;
  const userId=key.slice(7);const validId=z.string().uuid().safeParse(userId);const weight=Number(value);
  if(!validId.success||!Number.isSafeInteger(weight)||weight<1||weight>1000000000)return {ok:false,fieldErrors:{[key]:"Enter a whole-number weight from 1 to 1,000,000,000."},message:"Please correct the allocation weights."};
  weights.push({user_id:userId,weight_milli:weight});
 }
 if(!weights.length)return formError("Enter at least one positive member weight.");
 const supabase=await createClient();const {error}=await supabase.rpc("set_expense_custom_weights",{p_expense_id:id,p_weights:weights});
 if(error)return formError("The allocation weights could not be saved. Please try again.");
 redirect("/app/finance?weightsSaved=1");
}
export async function submitDeposit(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=depositSchema.safeParse({account_id:formData.get("account_id"),amount:formData.get("amount"),received_on:formData.get("received_on"),reference:formData.get("reference")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before recording a deposit.");
 let paisa:string;try{paisa=amount(parsed.data.amount)}catch{return {ok:false,fieldErrors:{amount:"Enter a valid positive amount in taka."},message:"Please correct the amount."};}
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("deposits").insert({mess_id:mess.id,account_id:parsed.data.account_id,member_user_id:user.id,amount_paisa:paisa,received_on:parsed.data.received_on,reference:parsed.data.reference??null,submitted_by:user.id});
 if(error)return formError("The deposit could not be submitted. Please try again.");
 redirect("/app/finance?saved=1");
}
const decision=z.object({id:z.string().uuid(),note:z.string().trim().max(500).optional()});
export async function reviewExpense(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=decision.safeParse({id:formData.get("id"),note:formData.get("note")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.rpc("review_expense",{p_expense_id:parsed.data.id,p_approve:formData.get("approve")==="yes",p_note:parsed.data.note??null});
 if(error)return formError("The expense decision could not be saved. Please refresh and try again.");
 redirect("/app/finance?reviewed=1");
}
export async function reviewDeposit(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=decision.safeParse({id:formData.get("id"),note:formData.get("note")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.rpc("review_deposit",{p_deposit_id:parsed.data.id,p_approve:formData.get("approve")==="yes",p_note:parsed.data.note??null});
 if(error)return formError("The deposit decision could not be saved. Please refresh and try again.");
 redirect("/app/finance?reviewed=1");
}
const monthSchema=z.object({month_start:monthStartSchema});
export async function freezeMonth(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=monthSchema.safeParse({month_start:formData.get("month_start")});if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")return formError("Only the owner can freeze an accounting month.");
 const supabase=await createClient();const {error}=await supabase.rpc("freeze_mess_month",{p_mess_id:mess.id,p_month:parsed.data.month_start});
 if(error)return formError("The month could not be frozen. Check whether it is already reconciled.");
 redirect("/app/finance?periodFrozen=1");
}
export async function reopenMonth(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=monthSchema.extend({reason:z.string().trim().min(10).max(500)}).safeParse({month_start:formData.get("month_start"),reason:formData.get("reason")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")return formError("Only the owner can reopen an accounting month.");
 const supabase=await createClient();const {error}=await supabase.rpc("reopen_mess_month",{p_mess_id:mess.id,p_month:parsed.data.month_start,p_reason:parsed.data.reason});
 if(error)return formError("The month could not be reopened. Please verify its reconciliation state.");
 redirect("/app/finance?periodReopened=1");
}
export async function generateSettlement(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=monthSchema.extend({account_id:z.string().uuid()});
 const parsed=schema.safeParse({month_start:formData.get("month_start"),account_id:formData.get("account_id")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")return formError("Only the owner can generate a settlement.");
 const supabase=await createClient();const {error}=await supabase.rpc("generate_mess_settlement",{p_mess_id:mess.id,p_month:parsed.data.month_start,p_fund_account_id:parsed.data.account_id});
 if(error)return formError("The settlement plan could not be generated. Please verify the month and fund account.");
 redirect("/app/finance?settled=1");
}
export async function recordSettlementPayment(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({transfer_id:z.string().uuid(),reference:z.string().trim().max(120).optional()});
 const parsed=schema.safeParse({transfer_id:formData.get("transfer_id"),reference:formData.get("reference")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can record settlement payments.");
 const supabase=await createClient();const {error}=await supabase.rpc("record_settlement_payment",{p_transfer_id:parsed.data.transfer_id,p_reference:parsed.data.reference??null});
 if(error)return formError("The settlement payment could not be recorded.");
 redirect("/app/finance?paymentRecorded=1");
}
