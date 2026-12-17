import { LoadMoreLink } from "@/components/load-more-link";
import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { publishNotice,acknowledgeNotice } from "./actions";
export default async function NoticesPage({searchParams}:{searchParams:Promise<{saved?:string;acknowledged?:string;error?:string;before?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const params=await searchParams;
 let noticeQuery=supabase.from("notices").select("id,title,body,priority,published_at").eq("mess_id",mess.id).order("published_at",{ascending:false});if(params.before)noticeQuery=noticeQuery.lt("published_at",params.before);
 const [{data:noticeRows,error},{data:acks},{data:{user}}]=await Promise.all([
  noticeQuery.limit(51),
  supabase.from("notice_acknowledgements").select("notice_id,user_id,acknowledged_at").eq("mess_id",mess.id),
  supabase.auth.getUser()
 ]);
 if(error)throw new Error("Unable to load notices");
 const ackUserIds=[...new Set((acks??[]).map(a=>a.user_id))];
 const {data:profiles}=ackUserIds.length?await supabase.from("profiles").select("id,display_name").in("id",ackUserIds):{data:[]};
 const profileName=(id:string)=>profiles?.find(p=>p.id===id)?.display_name||"Member";
 const notices=(noticeRows??[]).slice(0,50);const hasMoreNotices=(noticeRows??[]).length>50;const canPublish=["owner","first_manager","second_manager"].includes(mess.role);const isManager=canPublish;
 return <div className="page-stack"><div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()}</span><h1>Notices</h1><p className="muted">Important information for everyone in the mess.</p></div><span className="module-icon large" aria-hidden="true">⚑</span></div>
 {params.saved&&<PageNotice kind="success">Notice published.</PageNotice>}{params.acknowledged&&<PageNotice kind="success">Notice acknowledgement saved.</PageNotice>}{params.error&&<PageNotice kind="error">Could not complete notice action. Check your role and input.</PageNotice>}
 {canPublish&&<section className="content-panel"><div className="panel-heading"><div><h2>Publish a notice</h2><p>Only Owners and Managers can publish official notices.</p></div></div><ActionStateForm id="create-form" action={publishNotice} className="data-form single-form"><label>Title<input name="title" required maxLength={120}/></label><label>Details<textarea name="body" rows={4} required maxLength={5000}/></label><label>Priority<select name="priority"><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select></label><SubmitButton className="primary-button" type="submit">Publish notice</SubmitButton></ActionStateForm></section>}
 <section className="feed-list">{notices?.length?notices.map(n=>{const seen=(acks??[]).filter(a=>a.notice_id===n.id);const mine=seen.some(a=>a.user_id===user?.id);return <article className="content-panel" key={n.id}><div className="post-meta"><span className="status-chip">{n.priority.toUpperCase()}</span><small>{new Date(n.published_at).toLocaleString("en-BD",{timeZone:"Asia/Dhaka"})}</small></div><h2>{n.title}</h2><p className="notice-body">{n.body}</p><div className="notification-actions"><span className="muted">{seen.length} member{seen.length===1?"":"s"} acknowledged</span>{!mine&&<ActionStateForm action={acknowledgeNotice}><input type="hidden" name="notice_id" value={n.id}/><SubmitButton className="secondary-button" type="submit">Acknowledge</SubmitButton></ActionStateForm>}</div>{isManager&&seen.length>0&&<details><summary>Seen by</summary><p className="muted">{seen.map(a=>profileName(a.user_id)).join(", ")}</p></details>}</article>}):<section className="content-panel"><EmptyState title="Nothing here yet" description="No notices have been published." actionHref="#create-form" actionLabel="Publish a notice" /></section>}{hasMoreNotices&&notices.length>0&&<LoadMoreLink href={"/app/notices?before="+encodeURIComponent(notices[notices.length-1].published_at)} label="Load older notices"/>}</section></div>;
}
