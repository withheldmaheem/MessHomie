"use client";
import { useActionState,useEffect,useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import type { FormEvent } from "react";
import { sendMessage } from "./actions";
import { FileValidationInput } from "@/components/file-validation-input";
import { INITIAL_FORM_ACTION_STATE } from "@/lib/action-state";
export function OfflineComposer({conversationId,userId,clearDraft}:{conversationId:string;userId:string;clearDraft:boolean}){
 const key="messhub-message-draft:"+userId+":"+conversationId;
 const [body,setBody]=useState("");
 const [offline,setOffline]=useState(false);
 const [state,formAction,pending]=useActionState(sendMessage,INITIAL_FORM_ACTION_STATE);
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
 return <form action={formAction} onSubmit={submit} className="send-message-form" encType="multipart/form-data">
  <input type="hidden" name="conversation_id" value={conversationId}/>
  <label className="sr-only" htmlFor={"message-"+conversationId}>Message</label>
  <input id={"message-"+conversationId} name="body" value={body} onChange={event=>change(event.target.value)} maxLength={10000} placeholder="Write a message…" aria-invalid={Boolean(state.fieldErrors.body)} aria-describedby={state.fieldErrors.body?"message-error-"+conversationId:undefined}/>
  {state.fieldErrors.body&&<span id={"message-error-"+conversationId} className="field-error" role="alert">{state.fieldErrors.body}</span>}
  <label className="attachment-picker">Attach<FileValidationInput name="attachment" label="Message attachment" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain" maxBytes={10*1024*1024} allowedTypes={["image/jpeg","image/png","image/webp","application/pdf","text/plain"]} serverError={state.fieldErrors.attachment}/></label>
  <SubmitButton className="primary-button" type="submit" disabled={offline||pending}>Send</SubmitButton>
  {state.message&&<span className="field-error" role="alert">{state.message}</span>}
  {offline&&<span className="muted" role="status">Offline — your text draft is saved on this device. It will not send until you reconnect.</span>}
 </form>;
}
