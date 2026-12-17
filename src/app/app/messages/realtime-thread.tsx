"use client";

import { ActionStateForm } from "@/components/action-state-form";
import { useEffect,useRef,useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { deleteMessage,editMessage,toggleMessageReaction } from "./actions";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { REACTIONS, REACTION_GLYPHS } from "@/lib/messages";
type Reaction={reaction:string;count:number;mine:boolean};
type ChatMessage={id:string;sender_id:string;body:string;created_at:string;edited_at:string|null;deleted_at:string|null;attachment_name:string|null;attachment_mime_type:string|null;attachmentUrl:string|null;senderName:string;reactions:Reaction[]};
type Reader={user_id:string;display_name:string;last_read_at:string|null};
export function RealtimeThread({conversationId,messId,userId,initialMessages,readers}:{conversationId:string;messId:string;userId:string;initialMessages:ChatMessage[];readers:Reader[]}){
 const [messages,setMessages]=useState(initialMessages);
 const [readerState,setReaderState]=useState(readers);
 const [announcement,setAnnouncement]=useState("");
 const announcedIds=useRef(new Set(initialMessages.map((message)=>message.id)));
 useEffect(()=>{
  const newest=messages.filter((message)=>!announcedIds.current.has(message.id));
  newest.forEach((message)=>announcedIds.current.add(message.id));
  const incoming=newest.find((message)=>message.sender_id!==userId);
  if(incoming)setAnnouncement("New message from "+incoming.senderName+": "+incoming.body);
 },[messages,userId]);
 useEffect(()=>{
  setMessages(current=>{
   const merged=new Map(initialMessages.map(message=>[message.id,message]));
   current.forEach(message=>{if(!merged.has(message.id))merged.set(message.id,message);});
   return [...merged.values()].sort((a,b)=>a.created_at.localeCompare(b.created_at));
  });
 },[initialMessages]);
 useEffect(()=>{
  setReaderState(current=>{
   const merged=new Map(readers.map(reader=>[reader.user_id,reader]));
   current.forEach(reader=>{if(!merged.has(reader.user_id))merged.set(reader.user_id,reader);});
   return [...merged.values()];
  });
 },[readers]);
 useEffect(()=>{
  const supabase=createClient();
  const channel=supabase.channel("messhub-thread-"+conversationId)
   .on("postgres_changes",{event:"*",schema:"public",table:"messages",filter:"conversation_id=eq."+conversationId},async payload=>{
    const row=(payload.new??payload.old) as Record<string,unknown>;
    if(!row?.id)return;
    if(payload.eventType==="DELETE"){setMessages(current=>current.filter(m=>m.id!==String(row.id)));return;}
    const id=String(row.id);
    const attachmentPath=typeof row.attachment_path==="string"?row.attachment_path:null;
    const [profileResult, signedResult] = await Promise.all([
      supabase.from("profiles").select("display_name").eq("id",String(row.sender_id)).maybeSingle(),
      attachmentPath
        ? supabase.storage.from("messhub-chat").createSignedUrl(attachmentPath,300)
        : Promise.resolve({ data: null }),
    ]);
    const profile=profileResult.data;
    const signed=signedResult.data;
    const next:ChatMessage={id,sender_id:String(row.sender_id),body:String(row.body??""),created_at:String(row.created_at),edited_at:row.edited_at?String(row.edited_at):null,deleted_at:row.deleted_at?String(row.deleted_at):null,attachment_name:row.attachment_name?String(row.attachment_name):null,attachment_mime_type:row.attachment_mime_type?String(row.attachment_mime_type):null,attachmentUrl:signed?.signedUrl??null,senderName:profile?.display_name||"Member",reactions:[]};
    setMessages(current=>{const index=current.findIndex(m=>m.id===id);if(index<0)return [...current,next].sort((a,b)=>a.created_at.localeCompare(b.created_at));const copy=[...current];copy[index]={...copy[index],...next,reactions:copy[index].reactions};return copy;});
   })
   .on("postgres_changes",{event:"*",schema:"public",table:"conversation_members",filter:"conversation_id=eq."+conversationId},async payload=>{
    const row=(payload.new??payload.old) as Record<string,unknown>;if(!row?.user_id)return;
    const id=String(row.user_id);
    if(payload.eventType==="DELETE"){setReaderState(current=>current.filter(r=>r.user_id!==id));return;}
    const {data:profile}=await supabase.from("profiles").select("display_name").eq("id",id).maybeSingle();
    const next:Reader={user_id:id,display_name:profile?.display_name||"Member",last_read_at:row.last_read_at?String(row.last_read_at):null};
    setReaderState(current=>{const index=current.findIndex(r=>r.user_id===id);if(index<0)return [...current,next];const copy=[...current];copy[index]=next;return copy;});
   })
   .on("postgres_changes",{event:"*",schema:"public",table:"message_reactions",filter:"mess_id=eq."+messId},payload=>{
    const row=(payload.new??payload.old) as Record<string,unknown>;if(!row?.message_id||!row?.reaction||!row?.user_id)return;
    const messageId=String(row.message_id),reaction=String(row.reaction),actor=String(row.user_id),delta=payload.eventType==="DELETE"?-1:1;
    setMessages(current=>current.map(m=>{
      if(m.id!==messageId)return m;
      const existing=m.reactions.find(r=>r.reaction===reaction);
      const count=Math.max(0,(existing?.count||0)+delta);
      const reactions=m.reactions.filter(r=>r.reaction!==reaction);
      if(count>0)reactions.push({reaction,count,mine:actor===userId?delta>0:Boolean(existing?.mine)});
      return {...m,reactions};
    }));
   }).subscribe();
  return()=>{void supabase.removeChannel(channel);};
 },[conversationId,messId,userId]);
 return <><div className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</div><div className="message-history" role="log" aria-label="Conversation messages">
  {messages.map(message=>{
   const mine=message.sender_id===userId;
   const readBy=mine?readerState.filter(r=>r.user_id!==userId&&r.last_read_at&&new Date(r.last_read_at)>=new Date(message.created_at)):[];
   return <div className={mine?"message-bubble mine":"message-bubble"} key={message.id}>
    <b>{mine?"You":message.senderName}</b>
    <p>{message.body}</p>
    {message.attachmentUrl&&<p><a href={message.attachmentUrl} target="_blank" rel="noreferrer">{message.attachment_name||"Open attachment"} ↗</a></p>}
    <small>{new Date(message.created_at).toLocaleString("en-BD",{timeZone:"Asia/Dhaka",dateStyle:"short",timeStyle:"short"})}{message.edited_at?" · edited":""}</small>
    {readBy.length>0&&<small className="read-receipt" aria-label={"Read by "+readBy.map(r=>r.display_name).join(", ")}>Read by {readBy.map(r=>r.display_name).join(", ")}</small>}
    {!message.deleted_at&&<div className="message-reactions">{REACTIONS.map(reaction=><ActionStateForm action={toggleMessageReaction} key={reaction}><input type="hidden" name="message_id" value={message.id}/><button className="reaction-button" name="reaction" value={reaction} type="submit" aria-label={"React "+reaction} aria-pressed={message.reactions.some(r=>r.reaction===reaction&&r.mine)}>{REACTION_GLYPHS[reaction]} {message.reactions.find(r=>r.reaction===reaction)?.count||""}</button></ActionStateForm>)}</div>}
    {mine&&!message.deleted_at&&<details className="message-manage"><summary>Manage message</summary><ActionStateForm action={editMessage} className="send-message-form"><input type="hidden" name="message_id" value={message.id}/><input name="body" defaultValue={message.body} maxLength={10000} required aria-label="Edit message"/><button className="secondary-button" type="submit">Save edit</button></ActionStateForm><ActionStateForm action={deleteMessage}><input type="hidden" name="message_id" value={message.id}/><ConfirmSubmit label="Delete message" confirmLabel="Delete permanently" prompt="Delete this message? This cannot be undone." className="mini-reject"/></ActionStateForm></details>}
   </div>;
  })}
  {messages.length===0&&<p className="empty-copy">No messages yet. Start the conversation.</p>}
 </div></>;
}
