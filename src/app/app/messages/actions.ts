"use server";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { REACTIONS } from "@/lib/messages";

const conversationSchema=z.object({kind:z.enum(["group","private"]),title:z.string().trim().max(100).optional(),member_ids:z.array(z.string().uuid()).min(1).max(100)});
export async function createConversation(formData:FormData){
 const parsed=conversationSchema.safeParse({kind:formData.get("kind"),title:formData.get("title")||undefined,member_ids:formData.getAll("member_ids")});
 if(!parsed.success||(parsed.data.kind==="private"&&parsed.data.member_ids.length!==1))redirect("/app/messages?error=participants");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.rpc("create_conversation",{p_mess_id:mess.id,p_kind:parsed.data.kind,p_title:parsed.data.title??null,p_member_ids:parsed.data.member_ids});
 if(error)redirect("/app/messages?error=create");redirect("/app/messages?created=1");
}
export async function sendMessage(formData:FormData){
 const conversationId=z.string().uuid().safeParse(formData.get("conversation_id"));
 const body=String(formData.get("body")??"").trim();
 const file=formData.get("attachment");
 const hasFile=file instanceof File&&file.size>0;
 if(!conversationId.success||(!body&&!hasFile)||body.length>10000)redirect("/app/messages?error=message");
 if(hasFile&&((file as File).size>10*1024*1024||!["image/jpeg","image/png","image/webp","application/pdf","text/plain"].includes((file as File).type)))redirect("/app/messages?error=attachment");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {data:member}=await supabase.from("conversation_members").select("conversation_id").eq("mess_id",mess.id).eq("conversation_id",conversationId.data).eq("user_id",user.id).maybeSingle();
 if(!member)redirect("/app/messages?error=conversation");
 let attachmentPath:string|null=null;
 if(hasFile){
  const upload=file as File;const safeName=upload.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100)||"attachment";
  attachmentPath=mess.id+"/chat/"+conversationId.data+"/"+user.id+"/"+randomUUID()+"-"+safeName;
  const {error:uploadError}=await supabase.storage.from("messhub-chat").upload(attachmentPath,await upload.arrayBuffer(),{contentType:upload.type,upsert:false});
  if(uploadError)redirect("/app/messages?error=attachment-upload");
 }
 const {error}=await supabase.from("messages").insert({mess_id:mess.id,conversation_id:conversationId.data,sender_id:user.id,body:body||"Shared an attachment",attachment_path:attachmentPath,attachment_name:hasFile?(file as File).name:null,attachment_mime_type:hasFile?(file as File).type:null,attachment_size:hasFile?(file as File).size:null});
 if(error){if(attachmentPath)await supabase.storage.from("messhub-chat").remove([attachmentPath]);redirect("/app/messages?error=send");}
 redirect("/app/messages?sent=1&conversation="+conversationId.data);
}
export async function markConversationRead(formData:FormData){
 const id=z.string().uuid().safeParse(formData.get("conversation_id"));if(!id.success)redirect("/app/messages?error=conversation");
 const supabase=await createClient();const {error}=await supabase.rpc("mark_conversation_read",{p_conversation_id:id.data});
 if(error)redirect("/app/messages?error=read");redirect("/app/messages?read=1");
}
export async function editMessage(formData:FormData){
 const schema=z.object({message_id:z.string().uuid(),body:z.string().trim().min(1).max(10000)});
 const parsed=schema.safeParse({message_id:formData.get("message_id"),body:formData.get("body")});
 if(!parsed.success)redirect("/app/messages?error=edit");
 const supabase=await createClient();const {error}=await supabase.rpc("edit_messhub_message",{p_message_id:parsed.data.message_id,p_body:parsed.data.body});
 if(error)redirect("/app/messages?error=edit");redirect("/app/messages?edited=1");
}
export async function deleteMessage(formData:FormData){
 const id=z.string().uuid().safeParse(formData.get("message_id"));if(!id.success)redirect("/app/messages?error=delete");
 const supabase=await createClient();
 const {data:message}=await supabase.from("messages").select("attachment_path").eq("id",id.data).maybeSingle();
 const {error}=await supabase.rpc("delete_messhub_message",{p_message_id:id.data});
 if(error)redirect("/app/messages?error=delete");
 if(message?.attachment_path)await supabase.storage.from("messhub-chat").remove([message.attachment_path]);
 redirect("/app/messages?deleted=1");
}
export async function toggleMessageReaction(formData:FormData){
 const schema=z.object({message_id:z.string().uuid(),reaction:z.enum(REACTIONS)});
 const parsed=schema.safeParse({message_id:formData.get("message_id"),reaction:formData.get("reaction")});
 if(!parsed.success)redirect("/app/messages?error=reaction");
 const supabase=await createClient();const {error}=await supabase.rpc("toggle_message_reaction",{p_message_id:parsed.data.message_id,p_reaction:parsed.data.reaction});
 if(error)redirect("/app/messages?error=reaction");redirect("/app/messages?reacted=1");
}
