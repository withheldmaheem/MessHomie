"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const metadataSchema = z.object({
  title: z.string().trim().min(2).max(160),
  visibility: z.enum(["all_members", "managers"]),
});
const allowedTypes = new Set([
  "application/pdf", "image/jpeg", "image/png", "image/webp", "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);
const maxBytes = 20 * 1024 * 1024;

export async function uploadDocument(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=metadataSchema.safeParse({title:formData.get("title"),visibility:formData.get("visibility")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const file=formData.get("file");
 if(!(file instanceof File)||file.size<1||file.size>maxBytes||!allowedTypes.has(file.type))return {ok:false,fieldErrors:{file:"Choose a supported file smaller than 20 MB."},message:"Please check the selected document."};
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can upload documents.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const safeName=file.name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g,"-").slice(-100)||"document";
 const path=`${mess.id}/${crypto.randomUUID()}/${safeName}`;
 const {error:uploadError}=await supabase.storage.from("messhub-documents").upload(path,file,{contentType:file.type,upsert:false});
 if(uploadError)return formError("The document upload failed. Please try again.");
 const {error:rowError}=await supabase.from("documents").insert({mess_id:mess.id,title:parsed.data.title,storage_path:path,mime_type:file.type,byte_size:file.size,visibility:parsed.data.visibility,uploaded_by:user.id});
 if(rowError){await supabase.storage.from("messhub-documents").remove([path]);return formError("The document details could not be saved; the uploaded file was removed.");}
 redirect("/app/documents?saved=1");
}
