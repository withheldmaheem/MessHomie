"use client";
import { useEffect,useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { deleteMessage,editMessage,toggleMessageReaction } from "./actions";
type Reaction={reaction:string;count:number;mine:boolean};
type ChatMessage={id:string;sender_id:string;body:string;created_at:string;edited_at:string|null;deleted_at:string|null;attachment_name:string|null;attachment_mime_type:string|null;attachmentUrl:string|null;senderName:string;reactions:Reaction[]};
type Reader={user_id:string;display_name:string;last_read_at:string|null};
export function RealtimeThread({conversationId,userId,initialMessages,readers}:{conversationId:string;userId:string;initialMessages:ChatMessage[];readers:Reader[]}){
 const [messages,setMessages]=useState(initialMessages);
 useEffect(()=>{
  const supabase=createClient();
  const channel=supabase.channel("messhub-thread-"+conversationId)
   .on("postgres_changes",{event:"*",schema:"public",table:"messages",filter:"conversation_id=eq."+conversationId},async payload=>{
    const row=(payload.new??payload.old) as Record<string,unknown>;
    if(!row?.id)return;
    if(payload.eventType==="DELETE"){setMessages(current=>current.filter(m=>m.id!==row.id));return;}
    const id=String(row.id);
    const {data:profile}=await supabase.from("profiles").select("display_name").eq("id",String(row.sender_id)).maybeSingle();
    const path=typeof row.attachment_path==="string"?row.attachment_path:null;
    const {data:signed}=path?await supabase.storage.from("messhub-chat").createSignedUrl(path,300):{data:null};
    const next:ChatMessage={id,sender_id:String(row.sender_id),body:String(row.body??""),created_at:String(row.created_at),edited_at:row.edited_at?String(row.edited_at):null,deleted_at:row.deleted_at?String(row.deleted_at):null,attachment_name:row.attachment_name?String(row.attachment_name):null,attachment_mime_type:row.attachment_mime_type?String(row.attachment_mime_type):null,attachmentUrl:signed?.signedUrl??null,senderName:profile?.display_name||"Member",reactions:[]};
    setMessages(current=>{const index=current.findIndex(m=>m.id===id);if(index<0)return [...current,next].sort((a,b)=>a.created_at.localeCompare(b.created_at));const copy=[...current];copy[index]={...copy[index],...next,reactions:copy[index].reactions};return copy;});
   }).subscribe();
  return()=>{void supabase.removeChannel(channel);};
 },[conversationId]);
 return <div className="message-history" aria-live="polite" aria-relevant="additions text">
  {messages.map(message=>{
   const mine=message.sender_id===userId;
   const readBy=mine?readers.filter(r=>r.user_id!==userId&&r.last_read_at&&new Date(r.last_read_at)>=new Date(message.created_at)):[];
   return <div className={mine?"message-bubble mine":"message-bubble"} key={message.id}>
    <b>{mine?"You":message.senderName}</b>
    <p>{message.body}</p>
    {message.attachmentUrl&&<p><a href={message.attachmentUrl} target="_blank" rel="noreferrer">{message.attachment_name||"Open attachment"} ↗</a></p>}
    <small>{new Date(message.created_at).toLocaleString("en-BD",{timeZone:"Asia/Dhaka",dateStyle:"short",timeStyle:"short"})}{message.edited_at?" · edited":""}</small>
    {readBy.length>0&&<small className="read-receipt" aria-label={"Read by "+readBy.map(r=>r.display_name).join(", ")}>Read by {readBy.map(r=>r.display_name).join(", ")}</small>}
    {!message.deleted_at&&<div className="message-reactions">{["like","heart","laugh"].map(reaction=><form action={toggleMessageReaction} key={reaction}><input type="hidden" name="message_id" value={message.id}/><button className="reaction-button" name="reaction" value={reaction} type="submit" aria-label={"React "+reaction}>{reaction==="like"?"👍":reaction==="heart"?"❤️":"😂"} {message.reactions.find(r=>r.reaction===reaction)?.count||""}</button></form>)}</div>}
    {mine&&!message.deleted_at&&<details className="message-manage"><summary>Manage message</summary><form action={editMessage} className="send-message-form"><input type="hidden" name="message_id" value={message.id}/><input name="body" defaultValue={message.body} maxLength={10000} required aria-label="Edit message"/><button className="secondary-button" type="submit">Save edit</button></form><form action={deleteMessage}><input type="hidden" name="message_id" value={message.id}/><button className="text-action" type="submit">Delete message</button></form></details>}
   </div>;
  })}
  {messages.length===0&&<p className="empty-copy">No messages yet. Start the conversation.</p>}
 </div>;
}
