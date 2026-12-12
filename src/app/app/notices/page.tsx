import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { publishNotice } from "./actions";
export default async function NoticesPage({searchParams}:{searchParams:Promise<{saved?:string;error?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();
 const {data:notices,error}=await supabase.from("notices").select("id,title,body,priority,published_at").eq("mess_id",mess.id).order("published_at",{ascending:false}).limit(50);
 if(error)throw new Error("Unable to load notices");const params=await searchParams;const canPublish=["owner","first_manager","second_manager"].includes(mess.role);
 return <div className="page-stack"><div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()}</span><h1>Notices</h1><p className="muted">Important information for everyone in the mess.</p></div><span className="module-icon large">⚑</span></div>
 {params.saved&&<p className="notice-success" role="status">Notice published.</p>}{params.error&&<p className="notice-error" role="alert">Could not publish notice. Check your role and input.</p>}
 {canPublish&&<section className="content-panel"><div className="panel-heading"><div><h2>Publish a notice</h2><p>Only Owners and Managers can publish official notices.</p></div></div><form action={publishNotice} className="data-form single-form"><label>Title<input name="title" required maxLength={120}/></label><label>Details<textarea name="body" rows={4} required maxLength={5000}/></label><label>Priority<select name="priority"><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select></label><button className="primary-button" type="submit">Publish notice</button></form></section>}
 <section className="feed-list">{notices?.length?notices.map(n=><article className="content-panel" key={n.id}><div className="post-meta"><span className="status-chip">{n.priority.toUpperCase()}</span><small>{new Date(n.published_at).toLocaleString("en-BD",{timeZone:"Asia/Dhaka"})}</small></div><h2>{n.title}</h2><p className="notice-body">{n.body}</p></article>):<section className="content-panel"><p className="empty-copy">No notices have been published.</p></section>}</section></div>;
}
