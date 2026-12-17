import { LoadMoreLink } from "@/components/load-more-link";
import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { InvitationCreator } from "./invitation-creator";
import { revokeInvitation,offboardMember } from "./actions";
export default async function InvitationsPage({searchParams}:{searchParams:Promise<{revoked?:string;offboarded?:string;error?:string;before?:string}>}){
 const params=await searchParams;
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 if(!["owner","first_manager","second_manager"].includes(mess.role))redirect("/app?error=manager-only");
 const supabase=await createClient();
 let invitationQuery=supabase.from("mess_invitations").select("id,email_hint,intended_role,expires_at,revoked_at,redeemed_at,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false});
 if(params.before)invitationQuery=invitationQuery.lt("created_at",params.before);
 const [{data:invitationRows,error:iErr},{data:members,error:mErr}]=await Promise.all([
  invitationQuery.limit(101),
  supabase.from("mess_memberships").select("user_id,role,status,joined_at,profiles(display_name,username)").eq("mess_id",mess.id).order("joined_at",{ascending:false})
 ]);
 if(iErr||mErr)throw new Error("Unable to load invitation management");
 const invitations=(invitationRows??[]).slice(0,100);const hasMoreInvitations=(invitationRows??[]).length>100;
 const now=Date.now();const status=(i:{expires_at:string;revoked_at:string|null;redeemed_at:string|null})=>i.redeemed_at?"Used":i.revoked_at?"Revoked":new Date(i.expires_at).getTime()<=now?"Expired":"Active";
 return <div className="page-stack">
  <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · ACCESS CONTROL</span><h1>Invitations & members</h1><p className="muted">Manage one-time invitation links and tenant membership.</p></div><span className="module-icon large" aria-hidden="true">♧</span></div>
  {params.revoked&&<PageNotice kind="success">Invitation revoked.</PageNotice>}
  {params.offboarded&&<PageNotice kind="success">Member access removed.</PageNotice>}
  {params.error&&<PageNotice kind="error">Action could not be completed. Check the invitation/member state and your permission.</PageNotice>}
  <InvitationCreator/>
  <section className="content-panel"><div className="panel-heading"><div><h2>Invitation history</h2><p>Only token hashes are stored. Raw invitation tokens are never listed.</p></div></div>
   {(invitations??[]).length?(invitations??[]).map(inv=><article className="notification-item" key={inv.id}><div className="notification-content"><div className="notification-meta"><b>{inv.email_hint||"Any email"} · {inv.intended_role.replaceAll("_"," ")}</b><span>{status(inv)}</span></div><p>Expires {new Date(inv.expires_at).toLocaleString("en-BD",{timeZone:"Asia/Dhaka"})}</p>{status(inv)==="Active"&&<ActionStateForm action={revokeInvitation}><input type="hidden" name="invitation_id" value={inv.id}/><ConfirmSubmit label="Revoke invitation" confirmLabel="Confirm revoke" prompt="Revoke this invitation? Its token will stop working." className="mini-reject"/></ActionStateForm>}</div></article>):<EmptyState title="Nothing here yet" description="No invitations have been created." />}
  {hasMoreInvitations&&invitations.length>0&&<LoadMoreLink href={"/app/invitations?before="+encodeURIComponent(invitations[invitations.length-1].created_at)} label="Load older invitations"/>}
  </section>
  <section className="content-panel"><div className="panel-heading"><div><h2>Member lifecycle</h2><p>Removed members immediately lose access to this mess through membership-based RLS.</p></div></div>
   {(members??[]).map(m=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return <article className="notification-item" key={m.user_id}><div className="notification-content"><div className="notification-meta"><b>{p?.display_name||"Member"} {p?.username?("@"+p.username):""}</b><span>{m.role.replaceAll("_"," ")} · {m.status}</span></div><small>Joined {new Date(m.joined_at).toLocaleDateString("en-BD",{timeZone:"Asia/Dhaka"})}</small>{mess.role==="owner"&&m.status==="active"&&m.role!=="owner"&&<ActionStateForm action={offboardMember} className="data-form compact-form"><input type="hidden" name="user_id" value={m.user_id}/><label>Offboarding reason<input name="reason" required minLength={5} maxLength={300} placeholder="Reason for removal"/></label><ConfirmSubmit label="Offboard member" confirmLabel="Confirm offboarding" prompt="Remove this member’s access to the mess?" className="mini-reject"/></ActionStateForm>}</div></article>})}
  </section>
 </div>;
}
