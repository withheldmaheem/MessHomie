"use client";
import { useActionState,useEffect,useRef,useState } from "react";
import { createInvitation } from "./actions";
import type { FormActionState } from "@/lib/action-state";
type InvitationResult=FormActionState&{token?:string};
async function createInvitationStateAction(_previous:InvitationResult|null,formData:FormData):Promise<InvitationResult>{
 return createInvitation(formData);
}
export function InvitationCreator(){
 const [result,formAction,busy]=useActionState(createInvitationStateAction,null as InvitationResult|null);
 const [copied,setCopied]=useState<"link"|"token"|null>(null);
 const [emailHint,setEmailHint]=useState("");
 const [hours,setHours]=useState("24");
 const formRef=useRef<HTMLFormElement>(null);
 const resultRef=useRef<HTMLDivElement>(null);
 const linkInputRef=useRef<HTMLInputElement>(null);
 const tokenInputRef=useRef<HTMLInputElement>(null);
 const inviteUrl=result?.token?("/auth/sign-up?token="+encodeURIComponent(result.token)):null;
 useEffect(()=>{
  if(!result?.token)return;
  formRef.current?.reset();
  setEmailHint("");setHours("24");
  setCopied(null);
  requestAnimationFrame(()=>resultRef.current?.scrollIntoView({behavior:"smooth",block:"nearest"}));
 },[result]);
 async function copy(value:string,target:"link"|"token"){
  try{
   if(!navigator.clipboard?.writeText)throw new Error("Clipboard API unavailable");
   await navigator.clipboard.writeText(value);
   setCopied(target);
   window.setTimeout(()=>setCopied(current=>current===target?null:current),2000);
  }catch{
   const input=target==="link"?linkInputRef.current:tokenInputRef.current;
   input?.focus();input?.select();
   window.alert("Automatic copying was blocked. The value is selected below; press Ctrl+C or use Copy from your device menu.");
   setCopied(null);
  }
 }
 return <section className="content-panel">
  <div className="panel-heading"><div><h2>Create invitation</h2><p>Token is shown once. Copy it before leaving this page.</p></div></div>
  <form ref={formRef} action={formAction} className="data-form">
   <label>Email restriction (optional)<input name="email_hint" type="email" value={emailHint} onChange={event=>setEmailHint(event.target.value)} placeholder="member@example.com" aria-invalid={Boolean(result?.fieldErrors.email_hint)} aria-describedby={result?.fieldErrors.email_hint?"invitation-email-error":undefined}/>{result?.fieldErrors.email_hint&&<span id="invitation-email-error" className="field-error">{result.fieldErrors.email_hint}</span>}</label>
   <label>Role<select name="role" aria-invalid={Boolean(result?.fieldErrors.role)} aria-describedby={result?.fieldErrors.role?"invitation-role-error":undefined}><option value="member">Member</option></select>{result?.fieldErrors.role&&<span id="invitation-role-error" className="field-error">{result.fieldErrors.role}</span>}</label>
   <label>Expires in<select name="hours" value={hours} onChange={event=>setHours(event.target.value)} aria-invalid={Boolean(result?.fieldErrors.hours)} aria-describedby={result?.fieldErrors.hours?"invitation-hours-error":undefined}><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option><option value="720">30 days</option></select>{result?.fieldErrors.hours&&<span id="invitation-hours-error" className="field-error">{result.fieldErrors.hours}</span>}</label>
   <button className="primary-button" type="submit" disabled={busy}>{busy?"Creating…":"Generate invitation"}</button>
  </form>
  {result?.message&&<p className="notice-error" role="alert">{result.message}</p>}{result?.fieldErrors.form&&<p className="field-error" role="alert">{result.fieldErrors.form}</p>}
  {result?.token&&<div ref={resultRef} className="invitation-result" role="status" tabIndex={-1}>
   <b>Invitation created</b><p>Copy the link or token and share it privately. The token cannot be retrieved again.</p>
   <label>Invitation link<input ref={linkInputRef} readOnly value={inviteUrl??""}/></label>
   <button type="button" className="secondary-button" onClick={()=>void copy(new URL(inviteUrl??"",window.location.origin).toString(),"link")}>{copied==="link"?"Copied ✓":"Copy invitation link"}</button>
   <label>Raw token<input ref={tokenInputRef} readOnly value={result.token}/></label>
   <button type="button" className="text-action" onClick={()=>void copy(result.token??"","token")}>{copied==="token"?"Copied ✓":"Copy token"}</button>
  </div>}
 </section>;
}
