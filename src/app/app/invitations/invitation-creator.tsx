"use client";
import { useRef,useState } from "react";
import { createInvitation } from "./actions";
type CopyTarget="link"|"token";
export function InvitationCreator(){
 const [result,setResult]=useState<{token?:string;error?:string}|null>(null);
 const [busy,setBusy]=useState(false);
 const [copied,setCopied]=useState<CopyTarget|null>(null);
 const formRef=useRef<HTMLFormElement>(null);
 const resultRef=useRef<HTMLDivElement>(null);
 const linkInputRef=useRef<HTMLInputElement>(null);
 const tokenInputRef=useRef<HTMLInputElement>(null);
 const inviteUrl=result?.token?("/auth/sign-up?token="+encodeURIComponent(result.token)):null;
 async function submit(formData:FormData){
  setBusy(true);setResult(null);setCopied(null);
  try{
   const next=await createInvitation(formData);
   setResult(next);
   if(next.token){
    formRef.current?.reset();
    requestAnimationFrame(()=>resultRef.current?.scrollIntoView({behavior:"smooth",block:"nearest"}));
   }
  }catch{setResult({error:"Could not create the invitation. Please try again."});}
  finally{setBusy(false);}
 }
 async function copy(value:string,target:CopyTarget){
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
  <form ref={formRef} action={submit} className="data-form">
   <label>Email restriction (optional)<input name="email_hint" type="email" placeholder="member@example.com"/></label>
   <label>Role<select name="role"><option value="member">Member</option></select></label>
   <label>Expires in<select name="hours"><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option><option value="720">30 days</option></select></label>
   <button className="primary-button" type="submit" disabled={busy}>{busy?"Creating…":"Generate invitation"}</button>
  </form>
  {result?.error&&<p className="notice-error" role="alert">{result.error}</p>}
  {result?.token&&<div ref={resultRef} className="invitation-result" role="status" tabIndex={-1}>
   <b>Invitation created</b><p>Copy the link or token and share it privately. The token cannot be retrieved again.</p>
   <label>Invitation link<input ref={linkInputRef} readOnly value={inviteUrl??""}/></label>
   <button type="button" className="secondary-button" onClick={()=>void copy(new URL(inviteUrl??"",window.location.origin).toString(),"link")}>{copied==="link"?"Copied ✓":"Copy invitation link"}</button>
   <label>Raw token<input ref={tokenInputRef} readOnly value={result.token}/></label>
   <button type="button" className="text-action" onClick={()=>void copy(result.token??"","token")}>{copied==="token"?"Copied ✓":"Copy token"}</button>
  </div>}
 </section>;
}
