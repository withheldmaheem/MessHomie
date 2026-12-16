"use client";
import { useEffect,useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import type { FormEvent } from "react";
import { sendMessage } from "./actions";
import { FileValidationInput } from "@/components/file-validation-input";
export function OfflineComposer({conversationId,userId,clearDraft}:{conversationId:string;userId:string;clearDraft:boolean}){
 const key="messhub-message-draft:"+userId+":"+conversationId;
 const [body,setBody]=useState("");
 const [offline,setOffline]=useState(false);
 useEffect(()=>{
  const update=()=>setOffline(!navigator.onLine);
  update();
  window.addEventListener("online",update);
  window.addEventListener("offline",update);
  return()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update);};
 },[]);
 useEffect(()=>{
  if(clearDraft){localStorage.removeItem(key);setBody("");return;}
  setBody(localStorage.getItem(key)??"");
 },[key,clearDraft]);
 function change(value:string){setBody(value);if(value)localStorage.setItem(key,value);else localStorage.removeItem(key);}
 function submit(event:FormEvent<HTMLFormElement>){if(!navigator.onLine){event.preventDefault();setOffline(true);}}
 return <form action={sendMessage} onSubmit={submit} className="send-message-form" encType="multipart/form-data">
  <input type="hidden" name="conversation_id" value={conversationId}/>
  <label className="sr-only" htmlFor={"message-"+conversationId}>Message</label>
  <input id={"message-"+conversationId} name="body" value={body} onChange={event=>change(event.target.value)} maxLength={10000} placeholder="Write a message…"/>
  <label className="attachment-picker">Attach<FileValidationInput name="attachment" label="Message attachment" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain" maxBytes={10*1024*1024} allowedTypes={["image/jpeg","image/png","image/webp","application/pdf","text/plain"]}/></label>
  <SubmitButton className="primary-button" type="submit" disabled={offline}>Send</SubmitButton>
  {offline&&<span className="muted" role="status">Offline — your text draft is saved on this device. It will not send until you reconnect.</span>}
 </form>;
}
