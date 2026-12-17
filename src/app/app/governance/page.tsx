import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { nominateManager,voteManager } from "./actions";
function monthDhaka(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit"}).format(new Date());return p+"-01";}
export default async function GovernancePage({searchParams}:{searchParams:Promise<{saved?:string;voted?:string;error?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const month=monthDhaka();
 const [{data:members,error:mErr},{data:nominations,error:nErr},{data:votes,error:vErr},{data:{user}}]=await Promise.all([
  supabase.from("mess_memberships").select("user_id,role,profiles(display_name)").eq("mess_id",mess.id).eq("status","active").neq("role","owner"),
  supabase.from("manager_nominations").select("id,nominee_user_id,nominated_by,recommendation,created_at").eq("mess_id",mess.id).eq("month_start",month).order("created_at"),
  supabase.from("manager_votes").select("voter_user_id,nominee_user_id").eq("mess_id",mess.id).eq("month_start",month),
  supabase.auth.getUser()
 ]);
 if(mErr||nErr||vErr)throw new Error("Unable to load manager governance");
 const params=await searchParams;const nameFor=(id:string)=>{const m=(members??[]).find(x=>x.user_id===id);const p=Array.isArray(m?.profiles)?m?.profiles[0]:m?.profiles;return p?.display_name||"Member";};
 const candidateIds=[...new Set((nominations??[]).map(n=>n.nominee_user_id))];
 const currentVote=votes?.find(v=>v.voter_user_id===user?.id)?.nominee_user_id;
 const voteCounts=new Map<string,number>();for(const v of votes??[])voteCounts.set(v.nominee_user_id,(voteCounts.get(v.nominee_user_id)||0)+1);
 return <div className="page-stack">
  <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · MONTHLY GOVERNANCE</span><h1>Manager nominations</h1><p className="muted">Members can nominate and cast one advisory vote for this month. The Owner makes the final appointment.</p></div><span className="module-icon large" aria-hidden="true">⚖</span></div>
  {params.saved&&<PageNotice kind="success">Nomination recorded.</PageNotice>}{params.voted&&<PageNotice kind="success">Advisory vote recorded. You may change your vote before appointment.</PageNotice>}{params.error&&<PageNotice kind="error">Could not complete governance action. Check candidate eligibility.</PageNotice>}
  <section className="content-panel"><div className="panel-heading"><div><h2>Nominate an active member</h2><p>Month: {month}</p></div></div>
   <ActionStateForm action={nominateManager} className="data-form"><label>Candidate<select name="nominee_user_id" required><option value="">Choose member</option>{(members??[]).map(m=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return <option key={m.user_id} value={m.user_id}>{p?.display_name||"Member"}</option>;})}</select></label><label>Recommendation (optional)<input name="recommendation" maxLength={500} placeholder="Why would this person be a good manager?"/></label><SubmitButton className="primary-button" type="submit">Submit nomination</SubmitButton></ActionStateForm>
  </section>
  <section className="content-panel"><div className="panel-heading"><div><h2>Advisory voting</h2><p>{votes?.length??0} votes recorded · one vote per member</p></div></div>
   {candidateIds.length?candidateIds.map(id=>{const nomineeNominations=(nominations??[]).filter(n=>n.nominee_user_id===id);const count=voteCounts.get(id)||0;return <article className="appointment-card" key={id}><div><b>{nameFor(id)}</b><p>{count} advisory vote{count===1?"":"s"} · nominated by {nomineeNominations.map(n=>nameFor(n.nominated_by)).join(", ")}</p>{nomineeNominations.map(n=>n.recommendation&&<small key={n.id}>{n.recommendation}</small>)}</div><ActionStateForm action={voteManager}><input type="hidden" name="nominee_user_id" value={id}/><SubmitButton className={currentVote===id?"secondary-button":"primary-button"} type="submit">{currentVote===id?"Your current vote":"Vote for candidate"}</SubmitButton></ActionStateForm></article>}):<EmptyState title="Nothing here yet" description="No nominations yet. Nominate an active member to begin." />}
  </section>
  <section className="content-panel"><p className="muted">Advisory voting is not binding. Only the Owner can appoint First Manager and Second Manager. A candidate needs a nomination and at least one advisory vote when the Owner records an appointment as “After member vote”.</p></section>
 </div>;
}
