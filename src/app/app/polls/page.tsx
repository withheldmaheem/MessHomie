import { LoadMoreLink } from "@/components/load-more-link";
import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createPoll,castVote } from "./actions";
export default async function PollsPage({searchParams}:{searchParams:Promise<{saved?:string;voted?:string;error?:string;before?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const params=await searchParams;
 let pollQuery=supabase.from("polls").select("id,question,options,allow_multiple,closes_at,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false});if(params.before)pollQuery=pollQuery.lt("created_at",params.before);
 const [{data:pollRows,error},{data:votes},{data:{user}}]=await Promise.all([
  pollQuery.limit(31),
  supabase.from("poll_votes").select("poll_id,user_id,selected_options").eq("mess_id",mess.id),
  supabase.auth.getUser()
 ]);
 if(error)throw new Error("Unable to load polls");const polls=(pollRows??[]).slice(0,30);const hasMorePolls=(pollRows??[]).length>30;
 return <div className="page-stack"><div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()}</span><h1>Polls</h1><p className="muted">Make shared decisions with transparent member voting.</p></div><span className="module-icon large" aria-hidden="true">☷</span></div>
 {params.saved&&<PageNotice kind="success">Poll created.</PageNotice>}{params.voted&&<PageNotice kind="success">Your vote has been recorded.</PageNotice>}{params.error==="close-time"&&<PageNotice kind="error">The poll closing time must be a valid future time in Asia/Dhaka.</PageNotice>}{params.error&&params.error!=="close-time"&&<PageNotice kind="error">Could not complete this poll action.</PageNotice>}
 <section className="content-panel"><div className="panel-heading"><div><h2>Create a poll</h2><p>Enter one option per line (2–12 options).</p></div></div><ActionStateForm id="create-form" action={createPoll} className="data-form single-form"><label>Question<input name="question" minLength={5} maxLength={240} required placeholder="What should we cook this Friday?"/></label><label>Options<textarea name="options" rows={4} required placeholder={"Chicken curry\nFish curry\nVegetable khichuri"}/></label><label>Voting type<select name="allow_multiple"><option value="no">Choose one</option><option value="yes">Choose multiple</option></select></label><label>Closes at (optional)<input name="closes_at" type="datetime-local"/><small className="muted">Bangladesh time (Asia/Dhaka); must be in the future.</small></label><SubmitButton className="primary-button" type="submit">Create poll</SubmitButton></ActionStateForm></section>
 {polls?.map(poll=>{const pollVotes=(votes??[]).filter(v=>v.poll_id===poll.id);const mine=pollVotes.find(v=>v.user_id===user?.id);const closed=!!poll.closes_at&&new Date(poll.closes_at).getTime()<=Date.now();const counts=(poll.options as string[]).map((_,i)=>pollVotes.filter(v=>(v.selected_options as number[]).includes(i)).length);return <section className="content-panel" key={poll.id}><div className="panel-heading"><div><h2>{poll.question}</h2><p>{pollVotes.length} votes · {closed?"Closed":poll.allow_multiple?"Multiple choice":"Single choice"}</p></div><span className="status-chip">{closed?"Closed":"Open"}</span></div>
  <ActionStateForm action={castVote} className="poll-options"><input type="hidden" name="poll_id" value={poll.id}/>{(poll.options as string[]).map((option,i)=><label className="poll-option" key={i}><input type={poll.allow_multiple?"checkbox":"radio"} name="option" value={i} defaultChecked={!!mine&&(mine.selected_options as number[]).includes(i)} disabled={closed}/><span>{option}</span><b>{counts[i]}</b></label>)}{!closed&&<SubmitButton className="primary-button" type="submit">{mine?"Update vote":"Cast vote"}</SubmitButton>}</ActionStateForm>
 </section>})}
 {!polls?.length&&<section className="content-panel"><EmptyState title="Nothing here yet" description="No polls have been created yet." actionHref="#create-form" actionLabel="Create a poll" /></section>}{hasMorePolls&&polls.length>0&&<LoadMoreLink href={"/app/polls?before="+encodeURIComponent(polls[polls.length-1].created_at)} label="Load older polls"/>}</div>;
}
