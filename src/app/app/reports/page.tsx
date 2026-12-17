import { EmptyState } from "@/components/empty-state";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { formatPaisa } from "@/lib/finance";
import { ReportExport } from "./report-export";
type AuditRow={date:string;type:string;description:string;category:string;amount_paisa:string};
export default async function ReportsPage(){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const [{data:deposits,error:dErr},{data:allocations,error:aErr},{data:settlements,error:sErr}]=await Promise.all([
  supabase.from("deposits").select("amount_paisa,received_on,reference").eq("mess_id",mess.id).eq("member_user_id",user.id).eq("status","approved").order("received_on",{ascending:false}),
  supabase.from("expense_allocations").select("expense_id,allocated_paisa").eq("mess_id",mess.id).eq("user_id",user.id),
  supabase.from("settlements").select("month_period_id,net_amount_paisa,created_at").eq("mess_id",mess.id).eq("user_id",user.id)
 ]);
 if(dErr||aErr||sErr)throw new Error("Unable to load personal audit records");
 const expenseIds=[...new Set((allocations??[]).map(a=>a.expense_id))];
 const {data:expenses,error:eErr}=expenseIds.length?await supabase.from("expenses").select("id,category,description,incurred_on").eq("mess_id",mess.id).in("id",expenseIds):{data:[],error:null};
 if(eErr)throw new Error("Unable to load expense details");
 const rows:AuditRow[]=[
  ...(deposits??[]).map(d=>({date:d.received_on,type:"Deposit",description:d.reference||"Member deposit",category:"Deposit",amount_paisa:String(d.amount_paisa)})),
  ...(allocations??[]).map(a=>{const e=expenses?.find(x=>x.id===a.expense_id);return {date:e?.incurred_on||"",type:"Expense share",description:e?.description||"Shared expense",category:e?.category||"Expense",amount_paisa:String(-BigInt(a.allocated_paisa))};}),
  ...(settlements??[]).map(s=>({date:s.created_at.slice(0,10),type:"Settlement summary",description:"Calculated monthly position · "+formatPaisa(BigInt(s.net_amount_paisa)),category:"Non-cash calculation",amount_paisa:"0"}))
 ].sort((a,b)=>b.date.localeCompare(a.date));
 const total=rows.reduce((sum,r)=>sum+BigInt(r.amount_paisa),0n);
 return <div className="page-stack report-page"><div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · PERSONAL ACCOUNT</span><h1>Reports & personal audit</h1><p className="muted">A statement of approved deposits, allocated expense shares and recorded settlements.</p></div><span className="module-icon large" aria-hidden="true">▥</span></div>
  <section className="content-panel"><div className="panel-heading"><div><h2>Personal net position</h2><p>Positive means deposits exceed recorded allocations; negative means the reverse.</p></div><strong className={total>=0n?"positive":"negative"}>{formatPaisa(total)}</strong></div><ReportExport rows={rows}/></section>
  <section className="content-panel"><div className="panel-heading"><div><h2>Personal audit statement</h2><p>{rows.length} records · sorted newest first</p></div></div>
   {rows.length?<div className="data-table"><div className="table-head"><span>Date / description</span><span>Type</span><span>Amount</span></div>{rows.map((r,i)=><div className="table-row" key={r.type+"-"+r.date+"-"+i}><div><b>{r.description}</b><small>{r.date} · {r.category}</small></div><span>{r.type}</span><strong className={BigInt(r.amount_paisa)<0n?"negative":"positive"}>{formatPaisa(BigInt(r.amount_paisa))}</strong></div>)}</div>:<EmptyState title="Nothing here yet" description="No approved financial records are available for your account yet." />}
  </section>
  <p className="muted">This statement reflects approved records currently available in the mess ledger and allocation tables. It does not include pending submissions.</p>
 </div>;
}
