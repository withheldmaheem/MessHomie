"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { parseTakaToPaisa } from "@/lib/finance";
import { isoDateSchema } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const listSchema=z.object({title:z.string().trim().min(2).max(100),needed_on:isoDateSchema.optional()});
const itemSchema=z.object({list_id:z.string().uuid(),name:z.string().trim().min(1).max(100),quantity:z.coerce.number().positive().max(100000),unit:z.string().trim().min(1).max(20)});
export async function createBazarList(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=listSchema.safeParse({title:formData.get("title"),needed_on:formData.get("needed_on")||undefined});if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before creating a shopping list.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("bazar_lists").insert({mess_id:mess.id,created_by:user.id,...parsed.data});if(error)return formError("The shopping list could not be created.");
 redirect("/app/bazar?saved=1");
}
export async function addBazarItem(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=itemSchema.safeParse({list_id:formData.get("list_id"),name:formData.get("name"),quantity:formData.get("quantity"),unit:formData.get("unit")});if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before adding an item.");
 const supabase=await createClient();const {error}=await supabase.from("bazar_items").insert({mess_id:mess.id,...parsed.data});if(error)return formError("The item could not be added. Please try again.");
 redirect("/app/bazar?saved=1");
}
export async function assignBazarList(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({list_id:z.string().uuid(),assignee:z.string().uuid().nullable()});
 const assignee=formData.get("assignee");
 const parsed=schema.safeParse({list_id:formData.get("list_id"),assignee:assignee==="unassigned"?null:assignee});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.rpc("assign_bazar_list",{p_list_id:parsed.data.list_id,p_assignee:parsed.data.assignee});
 if(error)return formError("The shopping list assignment could not be saved.");
 redirect("/app/bazar?saved=1");
}

export async function markBazarItemPurchased(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({item_id:z.string().uuid(),cost_taka:z.string().trim().min(1).max(20)});
 const parsed=schema.safeParse({item_id:formData.get("item_id"),cost_taka:formData.get("cost_taka")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 let amount:string;try{amount=parseTakaToPaisa(parsed.data.cost_taka).toString()}catch{return {ok:false,fieldErrors:{cost_taka:"Enter a valid purchase cost."},message:"Please correct the purchase cost."};}
 const supabase=await createClient();const {error}=await supabase.rpc("update_bazar_item_purchase",{p_item_id:parsed.data.item_id,p_purchased:true,p_cost_paisa:amount});
 if(error)return formError("The purchase could not be recorded. Please try again.");
 redirect("/app/bazar?saved=1");
}
export async function uploadBazarReceipt(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({list_id:z.string().uuid()});const parsed=schema.safeParse({list_id:formData.get("list_id")});
 const file=formData.get("receipt");
 if(!parsed.success)return zodFieldErrors(parsed.error);
 if(!(file instanceof File)||file.size<1||file.size>10*1024*1024||!["application/pdf","image/jpeg","image/png","image/webp"].includes(file.type))return {ok:false,fieldErrors:{receipt:"Choose a PDF or image file smaller than 10 MB."},message:"Please check the receipt file."};
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before uploading a receipt.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100)||"receipt";
 const storagePath=`${mess.id}/bazar/${parsed.data.list_id}/${crypto.randomUUID()}-${safeName}`;
 const bytes=await file.arrayBuffer();
 const {error:uploadError}=await supabase.storage.from("messhub-documents").upload(storagePath,bytes,{contentType:file.type,upsert:false});
 if(uploadError)return formError("The receipt upload failed. Please try again.");
 const {error:recordError}=await supabase.from("bazar_receipts").insert({mess_id:mess.id,list_id:parsed.data.list_id,storage_path:storagePath,mime_type:file.type,byte_size:file.size,uploaded_by:user.id});
 if(recordError){await supabase.storage.from("messhub-documents").remove([storagePath]);return formError("The receipt could not be attached to the list; the uploaded file was removed.");}
 redirect("/app/bazar?receiptSaved=1");
}
export async function submitBazarExpense(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({list_id:z.string().uuid(),account_id:z.string().uuid(),category:z.string().trim().min(1).max(80),description:z.string().trim().min(1).max(300),incurred_on:isoDateSchema,split_policy:z.enum(["equal","meal_weighted"])});
 const parsed=schema.safeParse({list_id:formData.get("list_id"),account_id:formData.get("account_id"),category:formData.get("category"),description:formData.get("description"),incurred_on:formData.get("incurred_on"),split_policy:formData.get("split_policy")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.rpc("submit_bazar_expense",{p_list_id:parsed.data.list_id,p_account_id:parsed.data.account_id,p_category:parsed.data.category,p_description:parsed.data.description,p_incurred_on:parsed.data.incurred_on,p_split_policy:parsed.data.split_policy});
 if(error)return formError("The expense could not be submitted. Please try again.");
 redirect("/app/bazar?expenseSubmitted=1");
}
