import { LoadMoreLink } from "@/components/load-more-link";
import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createHandover,acceptHandover } from "./actions";
import { formatPaisa } from "@/lib/finance";
function previousMonth(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit"}).formatToParts(new Date());let y=Number(p.find(x=>x.type==="year")?.value);let m=Number(p.find(x=>x.type==="month")?.value)-1;if(m===0){m=12;y-=1;}return String(y)+"-"+String(m).padStart(2,"0")+"-01";}
export default async function HandoverPage({searchParams}:{searchParams:Promise<{created?:string;accepted?:string;error?:string;before?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");if(!["owner","first_manager","second_manager"].includes(mess.role))redirect("/app?error=manager-only");
 const supabase=await createClient();const params=await searchParams;let reportQuery=supabase.from("manager_handover_reports").select("id,month_start,outgoing_first_manager,outgoing_second_manager,incoming_first_manager,incoming_second_manager,common_fund_balance_paisa,reserve_balance_paisa,pending_expenses,pending_deposits,open_maintenance_tickets,open_bazar_lists,pending_disputes,notes,status,accepted_by,accepted_at,created_at").eq("mess_id",mess.id).order("month_start",{ascending:false});if(params.before)reportQuery=reportQuery.lt("month_start",params.before);
 const [{data:reportRows,error},{data:{user}}]=await Promise.all([
  reportQuery.limit(13),
  supabase.auth.getUser()
 ]);
 if(error)throw new Error("Unable to load handover reports");const reports=(reportRows??[]).slice(0,12);const hasMoreReports=(reportRows??[]).length>12;
 const ids=[...new Set((reports??[]).flatMap(r=>[r.outgoing_first_manager,r.outgoing_second_manager,r.incoming_first_manager,r.incoming_second_manager,r.accepted_by].filter((x):x is string=>Boolean(x))))];
 const {data:profiles}=ids.length?await supabase.from("profiles").select("id,display_name").in("id",ids):{data:[]};
 const name=(id:string|null)=>id?profiles?.find(p=>p.id===id)?.display_name||"Member":"Not appointed";
 return <div className="page-stack"><div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · MONTHLY TRANSITION</span><h1>Manager handover</h1><p className="muted">A financial and operational snapshot for the next management team.</p></div><span className="module-icon large" aria-hidden="true">⇄</span></div>
  {params.created&&<PageNotice kind="success">Handover report prepared.</PageNotice>}{params.accepted&&<PageNotice kind="success">Handover accepted.</PageNotice>}{params.error&&<PageNotice kind="error">Could not complete handover. The month may not be settled or the report may already exist.</PageNotice>}
  {mess.role==="owner"&&<section className="content-panel"><div className="panel-heading"><div><h2>Prepare handover</h2><p>Requires a completed monthly settlement.</p></div></div><ActionStateForm id="create-form" action={createHandover} className="data-form"><label>Settled month<input name="month_start" type="date" defaultValue={previousMonth()} required/></label><label className="form-wide">Handover notes<textarea name="notes" rows={4} maxLength={2000} placeholder="Outstanding work, vendor details, operational notes…"/></label><SubmitButton className="primary-button" type="submit">Prepare handover snapshot</SubmitButton></ActionStateForm></section>}
  <section className="page-stack"><div className="section-heading"><div><h2>Handover history</h2><p className="muted">{reports?.length??0} reports</p></div></div>
   {reports?.length?reports.map(r=><article className="content-panel" key={r.id}><div className="panel-heading"><div><h2>{r.month_start}</h2><p>{name(r.outgoing_first_manager)} / {name(r.outgoing_second_manager)} → {name(r.incoming_first_manager)} / {name(r.incoming_second_manager)}</p></div><span className="status-chip">{r.status}</span></div>
    <div className="summary-grid"><div><small>Common fund</small><b>{formatPaisa(r.common_fund_balance_paisa)}</b></div><div><small>Reserve</small><b>{formatPaisa(r.reserve_balance_paisa)}</b></div><div><small>Pending expenses</small><b>{r.pending_expenses}</b></div><div><small>Pending deposits</small><b>{r.pending_deposits}</b></div><div><small>Open maintenance</small><b>{r.open_maintenance_tickets}</b></div><div><small>Open bazar lists</small><b>{r.open_bazar_lists}</b></div><div><small>Pending disputes</small><b>{r.pending_disputes}</b></div></div>
    {r.notes&&<p>{r.notes}</p>}{r.status==="accepted"&&<p className="muted">Accepted by {name(r.accepted_by)} · {r.accepted_at?new Date(r.accepted_at).toLocaleString("en-BD",{timeZone:"Asia/Dhaka"}):""}</p>}
    {r.status==="pending"&&(user?.id===r.incoming_first_manager||user?.id===r.incoming_second_manager||mess.role==="owner")&&<ActionStateForm action={acceptHandover}><input type="hidden" name="report_id" value={r.id}/><SubmitButton className="primary-button" type="submit">Accept handover</SubmitButton></ActionStateForm>}
   </article>):<section className="content-panel"><EmptyState title="Nothing here yet" description="No handover reports yet." actionHref="#create-form" actionLabel="Create handover" /></section>}
   {hasMoreReports&&reports.length>0&&<LoadMoreLink href={"/app/handover?before="+encodeURIComponent(reports[reports.length-1].month_start)} label="Load older handovers"/>}
  </section>
 </div>;
}
