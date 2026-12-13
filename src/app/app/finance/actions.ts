"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { parseTakaToPaisa } from "@/lib/finance";
import { isoDateSchema, monthStartSchema } from "@/lib/validation";

const accountSchema=z.object({name:z.string().trim().min(2).max(60),kind:z.enum(["cash","bank","mobile_wallet"]),is_reserve:z.enum(["yes","no"])});
const expenseSchema=z.object({account_id:z.string().uuid(),amount:z.string().min(1).max(18),category:z.string().trim().min(2).max(50),description:z.string().trim().min(2).max(240),incurred_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),split_policy:z.enum(["equal","meal_weighted"])});
const depositSchema=z.object({account_id:z.string().uuid(),amount:z.string().min(1).max(18),received_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),reference:z.string().trim().max(100).optional()});
function amount(value:string){const parsed=parseTakaToPaisa(value);if(parsed<=0n||parsed>9223372036854775807n)throw new RangeError("Amount is outside supported range");return parsed.toString();}
export async function createAccount(formData:FormData){
 const parsed=accountSchema.safeParse({name:formData.get("name"),kind:formData.get("kind"),is_reserve:formData.get("is_reserve")});
 if(!parsed.success)redirect("/app/finance?error=invalid-account");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("mess_accounts").insert({mess_id:mess.id,name:parsed.data.name,kind:parsed.data.kind,is_reserve:parsed.data.is_reserve==="yes",created_by:user.id});
 if(error)redirect("/app/finance?error=account-create-failed");redirect("/app/finance?saved=1");
}
export async function submitExpense(formData:FormData){
 const parsed=expenseSchema.safeParse({account_id:formData.get("account_id"),amount:formData.get("amount"),category:formData.get("category"),description:formData.get("description"),incurred_on:formData.get("incurred_on"),split_policy:formData.get("split_policy")});
 if(!parsed.success)redirect("/app/finance?error=invalid-expense");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 let paisa:string;try{paisa=amount(parsed.data.amount)}catch{redirect("/app/finance?error=invalid-amount")}
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("expenses").insert({mess_id:mess.id,account_id:parsed.data.account_id,amount_paisa:paisa,category:parsed.data.category,description:parsed.data.description,incurred_on:parsed.data.incurred_on,split_policy:parsed.data.split_policy,submitted_by:user.id});
 if(error)redirect("/app/finance?error=expense-submit-failed");redirect("/app/finance?saved=1");
}
export async function submitDeposit(formData:FormData){
 const parsed=depositSchema.safeParse({account_id:formData.get("account_id"),amount:formData.get("amount"),received_on:formData.get("received_on"),reference:formData.get("reference")||undefined});
 if(!parsed.success)redirect("/app/finance?error=invalid-deposit");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 let paisa:string;try{paisa=amount(parsed.data.amount)}catch{redirect("/app/finance?error=invalid-amount")}
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("deposits").insert({mess_id:mess.id,account_id:parsed.data.account_id,member_user_id:user.id,amount_paisa:paisa,received_on:parsed.data.received_on,reference:parsed.data.reference??null,submitted_by:user.id});
 if(error)redirect("/app/finance?error=deposit-submit-failed");redirect("/app/finance?saved=1");
}
const decision=z.object({id:z.string().uuid(),note:z.string().trim().max(500).optional()});
export async function reviewExpense(formData:FormData){
 const parsed=decision.safeParse({id:formData.get("id"),note:formData.get("note")||undefined});
 if(!parsed.success)redirect("/app/finance?error=invalid-decision");
 const supabase=await createClient();const {error}=await supabase.rpc("review_expense",{p_expense_id:parsed.data.id,p_approve:formData.get("approve")==="yes",p_note:parsed.data.note??null});
 if(error)redirect("/app/finance?error=review-failed");redirect("/app/finance?reviewed=1");
}
export async function reviewDeposit(formData:FormData){
 const parsed=decision.safeParse({id:formData.get("id"),note:formData.get("note")||undefined});
 if(!parsed.success)redirect("/app/finance?error=invalid-decision");
 const supabase=await createClient();const {error}=await supabase.rpc("review_deposit",{p_deposit_id:parsed.data.id,p_approve:formData.get("approve")==="yes",p_note:parsed.data.note??null});
 if(error)redirect("/app/finance?error=review-failed");redirect("/app/finance?reviewed=1");
}

const monthSchema=z.object({month_start:monthStartSchema});
export async function freezeMonth(formData:FormData){
 const parsed=monthSchema.safeParse({month_start:formData.get("month_start")});if(!parsed.success)redirect("/app/finance?error=month");
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")redirect("/app/finance?error=forbidden");
 const supabase=await createClient();const {error}=await supabase.rpc("freeze_mess_month",{p_mess_id:mess.id,p_month:parsed.data.month_start});
 if(error)redirect("/app/finance?error=freeze");redirect("/app/finance?periodFrozen=1");
}
export async function reopenMonth(formData:FormData){
 const parsed=monthSchema.extend({reason:z.string().trim().min(10).max(500)}).safeParse({month_start:formData.get("month_start"),reason:formData.get("reason")});
 if(!parsed.success)redirect("/app/finance?error=reopen");
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")redirect("/app/finance?error=forbidden");
 const supabase=await createClient();const {error}=await supabase.rpc("reopen_mess_month",{p_mess_id:mess.id,p_month:parsed.data.month_start,p_reason:parsed.data.reason});
 if(error)redirect("/app/finance?error=reopen");redirect("/app/finance?periodReopened=1");
}
export async function generateSettlement(formData:FormData){
 const schema=monthSchema.extend({account_id:z.string().uuid()});
 const parsed=schema.safeParse({month_start:formData.get("month_start"),account_id:formData.get("account_id")});
 if(!parsed.success)redirect("/app/finance?error=settlement");
 const mess=await getCurrentMess();if(!mess||mess.role!=="owner")redirect("/app/finance?error=forbidden");
 const supabase=await createClient();const {error}=await supabase.rpc("generate_mess_settlement",{p_mess_id:mess.id,p_month:parsed.data.month_start,p_fund_account_id:parsed.data.account_id});
 if(error)redirect("/app/finance?error=settlement");redirect("/app/finance?settled=1");
}
export async function recordSettlementPayment(formData:FormData){
 const schema=z.object({transfer_id:z.string().uuid(),reference:z.string().trim().max(120).optional()});
 const parsed=schema.safeParse({transfer_id:formData.get("transfer_id"),reference:formData.get("reference")||undefined});
 if(!parsed.success)redirect("/app/finance?error=payment");
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))redirect("/app/finance?error=forbidden");
 const supabase=await createClient();const {error}=await supabase.rpc("record_settlement_payment",{p_transfer_id:parsed.data.transfer_id,p_reference:parsed.data.reference??null});
 if(error)redirect("/app/finance?error=payment");redirect("/app/finance?paymentRecorded=1");
}
