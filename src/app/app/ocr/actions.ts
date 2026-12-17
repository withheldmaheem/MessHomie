"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { parseTakaToPaisa } from "@/lib/finance";
import { isoDateSchema } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
export async function uploadReceiptDraft(_previousState:FormActionState,formData:FormData):Promise<FormActionState>{
 const file=formData.get("receipt");const rawText=String(formData.get("raw_text")??"").slice(0,12000);
 const merchant=String(formData.get("merchant")??"").trim().slice(0,120);
 const amount=String(formData.get("amount")??"").trim().slice(0,20);
 const date=String(formData.get("incurred_on")??"").trim();
 const fieldErrors:Record<string,string>={};
 if(!(file instanceof File)||file.size<1||file.size>10*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type))fieldErrors.receipt="Choose a JPG, PNG or WebP image under 10 MB.";
 if(rawText.length<1)fieldErrors.raw_text="Add or scan receipt text before saving.";
 if(!isoDateSchema.safeParse(date).success)fieldErrors.incurred_on="Enter a valid purchase date.";
 if(Object.keys(fieldErrors).length)return {ok:false,fieldErrors,message:"Check the highlighted receipt fields."};
 if(!(file instanceof File))return {ok:false,fieldErrors:{receipt:"Choose a valid receipt image."},message:"The receipt was not saved."};
 if(amount){try{const paisa=parseTakaToPaisa(amount);if(paisa<=0n||paisa>9223372036854775807n)throw new Error("amount");}catch{return {ok:false,fieldErrors:{amount:"Enter a valid positive amount."},message:"Receipt amount needs attention."};}}
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100)||"receipt-image";
 const storagePath=mess.id+"/ocr/"+user.id+"/"+randomUUID()+"-"+safeName;
 const {error:uploadError}=await supabase.storage.from("messhub-documents").upload(storagePath,await file.arrayBuffer(),{contentType:file.type,upsert:false});
 if(uploadError)return {ok:false,fieldErrors:{receipt:"Receipt upload failed. Please try again."},message:"The receipt was not saved."};
 const {error}=await supabase.from("ocr_receipt_drafts").insert({mess_id:mess.id,uploaded_by:user.id,storage_path:storagePath,extracted_fields:{raw_text:rawText,merchant,amount_taka:amount,incurred_on:date,source:"tesseract.js-browser"},status:"needs_review"});
 if(error){await supabase.storage.from("messhub-documents").remove([storagePath]);return {ok:false,fieldErrors:{raw_text:"The receipt draft could not be saved. Please retry."},message:"The receipt was not saved."};}
 redirect("/app/ocr?saved=1");
}
export async function acceptOcrDraft(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({draft_id:z.string().uuid(),account_id:z.string().uuid(),amount:z.string().min(1).max(20),category:z.string().trim().min(1).max(80),description:z.string().trim().min(1).max(300),incurred_on:isoDateSchema,split_policy:z.enum(["equal","meal_weighted"])});
 const parsed=schema.safeParse({draft_id:formData.get("draft_id"),account_id:formData.get("account_id"),amount:formData.get("amount"),category:formData.get("category"),description:formData.get("description"),incurred_on:formData.get("incurred_on"),split_policy:formData.get("split_policy")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 let paisa:string;try{paisa=parseTakaToPaisa(parsed.data.amount).toString();if(BigInt(paisa)<=0n)throw new Error("amount");}catch{return {ok:false,fieldErrors:{amount:"Enter a valid positive amount in taka."},message:"Please correct the receipt amount."};}
 const supabase=await createClient();const {error}=await supabase.rpc("accept_ocr_receipt_draft",{p_draft_id:parsed.data.draft_id,p_account_id:parsed.data.account_id,p_category:parsed.data.category,p_description:parsed.data.description,p_incurred_on:parsed.data.incurred_on,p_amount_paisa:paisa,p_split_policy:parsed.data.split_policy});
 if(error)return formError("The OCR receipt could not be converted into an expense. Please try again.");
 redirect("/app/finance?saved=1");
}
