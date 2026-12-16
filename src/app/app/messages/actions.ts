"use server";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { REACTIONS } from "@/lib/messages";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const conversationSchema=z.object({kind:z.enum(["group","private"]),title:z.string().trim().max(100).optional(),member_ids:z.array(z.string().uuid()).min(1).max(100)});
export async function createConversation(_previousState:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=conversationSchema.safeParse({kind:formData.get("kind"),title:formData.get("title")||undefined,member_ids:formData.getAll("member_ids")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 if(parsed.data.kind==="private"&&parsed.data.member_ids.length!==1)return {ok:false,fieldErrors:{member_ids:"Choose exactly one member for a private conversation."},message:"Please correct the participants."};
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before creating a conversation.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.rpc("create_conversation",{p_mess_id:mess.id,p_kind:parsed.data.kind,p_title:parsed.data.title??null,p_member_ids:parsed.data.member_ids});
 if(error)return formError("The conversation could not be created. Check the selected members and try again.");
 redirect("/app/messages?created=1");
}
export async function sendMessage(_previousState:FormActionState,formData:FormData):Promise<FormActionState>{
 const conversationId=z.string().uuid().safeParse(formData.get("conversation_id"));
 const body=String(formData.get("body")??"").trim();
 const file=formData.get("attachment");
 const hasFile=file instanceof File&&file.size>0;
 const fieldErrors:Record<string,string>={};
 if(!conversationId.success)fieldErrors.conversation_id="Choose a valid conversation.";
 if(!body&&!hasFile)fieldErrors.body="Write a message or attach a file.";
 if(body.length>10000)fieldErrors.body="Messages must be 10,000 characters or fewer.";
 if(hasFile&&((file as File).size>10*1024*1024||!["image/jpeg","image/png","image/webp","application/pdf","text/plain"].includes((file as File).type)))fieldErrors.attachment="Choose an image, PDF or text file under 10 MB.";
 if(Object.keys(fieldErrors).length)return {ok:false,fieldErrors,message:"Check the highlighted fields and try again."};
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {data:member}=await supabase.from("conversation_members").select("conversation_id").eq("mess_id",mess.id).eq("conversation_id",conversationId.data).eq("user_id",user.id).maybeSingle();
 if(!member)return {ok:false,fieldErrors:{conversation_id:"You no longer have access to this conversation."},message:"Message was not sent."};
 let attachmentPath:string|null=null;
 if(hasFile){
  const upload=file as File;const safeName=upload.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100)||"attachment";
  attachmentPath=mess.id+"/chat/"+conversationId.data+"/"+user.id+"/"+randomUUID()+"-"+safeName;
  const {error:uploadError}=await supabase.storage.from("messhub-chat").upload(attachmentPath,await upload.arrayBuffer(),{contentType:upload.type,upsert:false});
  if(uploadError)return {ok:false,fieldErrors:{attachment:"The attachment could not be uploaded. Please try again."},message:"Message was not sent."};
 }
 const {error}=await supabase.from("messages").insert({mess_id:mess.id,conversation_id:conversationId.data,sender_id:user.id,body:body||"Shared an attachment",attachment_path:attachmentPath,attachment_name:hasFile?(file as File).name:null,attachment_mime_type:hasFile?(file as File).type:null,attachment_size:hasFile?(file as File).size:null});
 if(error){if(attachmentPath)await supabase.storage.from("messhub-chat").remove([attachmentPath]);return {ok:false,fieldErrors:{body:"The message could not be sent. Please retry."},message:"Message was not sent."};}
 redirect("/app/messages?sent=1&conversation="+conversationId.data);
}
export async function markConversationRead(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const id=z.string().uuid().safeParse(formData.get("conversation_id"));if(!id.success)return formError("The conversation reference is invalid.");
 const supabase=await createClient();const {error}=await supabase.rpc("mark_conversation_read",{p_conversation_id:id.data});
 if(error)return formError("The conversation could not be marked as read.");
 redirect("/app/messages?read=1");
}
export async function editMessage(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({message_id:z.string().uuid(),body:z.string().trim().min(1).max(10000)});
 const parsed=schema.safeParse({message_id:formData.get("message_id"),body:formData.get("body")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.rpc("edit_messhub_message",{p_message_id:parsed.data.message_id,p_body:parsed.data.body});
 if(error)return formError("The message could not be edited. It may have been removed or your permission may have changed.");
 redirect("/app/messages?edited=1");
}

export async function deleteMessage(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const id=z.string().uuid().safeParse(formData.get("message_id"));if(!id.success)return formError("The message reference is invalid.");
 const supabase=await createClient();const {data:message}=await supabase.from("messages").select("attachment_path").eq("id",id.data).maybeSingle();
 const {error}=await supabase.rpc("delete_messhub_message",{p_message_id:id.data});
 if(error)return formError("The message could not be deleted. It may already have been removed.");
 if(message?.attachment_path)await supabase.storage.from("messhub-chat").remove([message.attachment_path]);
 redirect("/app/messages?deleted=1");
}
export async function toggleMessageReaction(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const schema=z.object({message_id:z.string().uuid(),reaction:z.enum(REACTIONS)});
 const parsed=schema.safeParse({message_id:formData.get("message_id"),reaction:formData.get("reaction")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.rpc("toggle_message_reaction",{p_message_id:parsed.data.message_id,p_reaction:parsed.data.reaction});
 if(error)return formError("Your reaction could not be saved. Please try again.");
 redirect("/app/messages?reacted=1");
}
