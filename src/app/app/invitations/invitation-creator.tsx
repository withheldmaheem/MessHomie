"use client";
import { useState } from "react";
import { createInvitation } from "./actions";
export function InvitationCreator(){
 const [result,setResult]=useState<{token?:string;error?:string}|null>(null);
 const [busy,setBusy]=useState(false);
 async function submit(formData:FormData){setBusy(true);setResult(null);try{setResult(await createInvitation(formData));}finally{setBusy(false);}}
 const inviteUrl=result?.token?("/auth/sign-up?token="+encodeURIComponent(result.token)):null;
 return <section className="content-panel">
  <div className="panel-heading"><div><h2>Create invitation</h2><p>Token is shown once. Copy it before leaving this page.</p></div></div>
  <form action={submit} className="data-form">
   <label>Email restriction (optional)<input name="email_hint" type="email" placeholder="member@example.com"/></label>
   <label>Role<select name="role"><option value="member">Member</option><option value="first_manager">First Manager</option><option value="second_manager">Second Manager</option></select></label>
   <label>Expires in<select name="hours"><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option><option value="720">30 days</option></select></label>
   <button className="primary-button" type="submit" disabled={busy}>{busy?"Creating…":"Generate invitation"}</button>
  </form>
  {result?.error&&<p className="notice-error" role="alert">{result.error}</p>}
  {result?.token&&<div className="invitation-result" role="status"><b>Invitation created</b><p>Copy the link or token and share it privately. The token cannot be retrieved again.</p><label>Invitation link<input readOnly value={inviteUrl??""}/></label><button type="button" className="secondary-button" onClick={()=>void navigator.clipboard.writeText(new URL(inviteUrl??"",window.location.origin).toString())}>Copy invitation link</button><label>Raw token<input readOnly value={result.token}/></label><button type="button" className="text-action" onClick={()=>void navigator.clipboard.writeText(result.token??"")}>Copy token</button></div>}
 </section>;
}
