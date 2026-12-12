import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createAccount, submitExpense, submitDeposit, reviewExpense, reviewDeposit } from "./actions";

function todayDhaka(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v=(k:string)=>p.find(x=>x.type===k)?.value??"";return `${v("year")}-${v("month")}-${v("day")}`;}
function taka(paisa:string|number|bigint){return `৳${(Number(paisa)/100).toLocaleString("en-BD",{minimumFractionDigits:2,maximumFractionDigits:2})}`;}
export default async function FinancePage({searchParams}:{searchParams:Promise<{saved?:string;reviewed?:string;error?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 const supabase=await createClient();
 const [{data:accounts,error:aErr},{data:expenses,error:eErr},{data:deposits,error:dErr},{data:ledger,error:lErr},{data:{user}}]=await Promise.all([
  supabase.from("mess_accounts").select("id,name,kind,is_reserve").eq("mess_id",mess.id).order("created_at"),
  supabase.from("expenses").select("id,amount_paisa,category,description,incurred_on,status,submitted_by").eq("mess_id",mess.id).order("created_at",{ascending:false}).limit(30),
  supabase.from("deposits").select("id,amount_paisa,received_on,status,member_user_id,reference,submitted_by").eq("mess_id",mess.id).order("created_at",{ascending:false}).limit(30),
  supabase.from("ledger_entries").select("id,kind,amount_paisa,description,period_month,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false}).limit(30),
  supabase.auth.getUser()
 ]);
 if(aErr||eErr||dErr||lErr)throw new Error("Unable to load finance records");
 const params=await searchParams;const canManage=["owner","first_manager","second_manager"].includes(mess.role);
 const pendingExpenses=(expenses??[]).filter(x=>x.status==="pending"&&x.submitted_by!==user?.id);
 const pendingDeposits=(deposits??[]).filter(x=>x.status==="pending"&&x.submitted_by!==user?.id);
 return <div className="page-stack">
  <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · BDT</span><h1>Finance</h1><p className="muted">All amounts are stored as integer paisa. Approved records post to the append-only ledger.</p></div><span className="module-icon large">৳</span></div>
  {params.saved&&<p className="notice-success" role="status">Record saved.</p>}{params.reviewed&&<p className="notice-success" role="status">Decision recorded.</p>}{params.error&&<p className="notice-error" role="alert">The operation could not be completed. Verify your permission, amount and accounting period.</p>}
  {canManage&&<section className="content-panel"><div className="panel-heading"><div><h2>Manage accounts</h2><p>Cash, bank and mobile wallet accounts.</p></div></div>
   <div className="account-pills">{accounts?.map(a=><span key={a.id} className="account-pill">{a.name} · {a.kind}{a.is_reserve?" · Reserve":""}</span>)}</div>
   <form action={createAccount} className="data-form compact-form"><label>Account name<input name="name" required minLength={2} maxLength={60} placeholder="Cash box"/></label><label>Type<select name="kind"><option value="cash">Cash</option><option value="bank">Bank</option><option value="mobile_wallet">Mobile wallet</option></select></label><label>Fund type<select name="is_reserve"><option value="no">Common fund</option><option value="yes">Reserve fund</option></select></label><button className="primary-button" type="submit">Add account</button></form>
  </section>}
  <section className="two-column">
   <div className="content-panel"><div className="panel-heading"><div><h2>Submit expense</h2><p>Requires a second-person review before posting.</p></div></div>
    {accounts?.length?<form action={submitExpense} className="data-form single-form"><label>Account<select name="account_id" required>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Amount (৳)<input name="amount" inputMode="decimal" placeholder="250.00" required/></label><label>Category<input name="category" required maxLength={50} placeholder="Groceries"/></label><label>Description<input name="description" required maxLength={240} placeholder="Rice and vegetables"/></label><label>Date<input name="incurred_on" type="date" defaultValue={todayDhaka()} required/></label><label>Split policy<select name="split_policy"><option value="equal">Equal share</option><option value="meal_weighted">Meal weighted</option></select></label><button className="primary-button" type="submit">Submit for review</button></form>:<p className="empty-copy">An Owner or Manager must add a finance account first.</p>}
   </div>
   <div className="content-panel"><div className="panel-heading"><div><h2>Record deposit</h2><p>Deposits are posted only after review.</p></div></div>
    {accounts?.length?<form action={submitDeposit} className="data-form single-form"><label>Account<select name="account_id" required>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Amount (৳)<input name="amount" inputMode="decimal" placeholder="1000.00" required/></label><label>Received date<input name="received_on" type="date" defaultValue={todayDhaka()} required/></label><label>Reference (optional)<input name="reference" maxLength={100} placeholder="Transaction note"/></label><button className="primary-button" type="submit">Submit deposit</button></form>:<p className="empty-copy">Add an account before recording deposits.</p>}
   </div>
  </section>
  {canManage&&<section className="content-panel"><div className="panel-heading"><div><h2>Pending approvals</h2><p>Maker-checker: you cannot approve your own submission.</p></div></div>
   {[...pendingExpenses.map(x=>({...x,kind:"Expense"})),...pendingDeposits.map(x=>({...x,kind:"Deposit"}))].length===0?<p className="empty-copy">No items awaiting your review.</p>:
   <div className="approval-list">{pendingExpenses.map(x=><article className="approval-item" key={x.id}><div><b>{x.description}</b><small>{x.category} · {x.incurred_on} · {taka(x.amount_paisa)}</small></div><form action={reviewExpense}><input type="hidden" name="id" value={x.id}/><button name="approve" value="yes" className="mini-approve">Approve</button><button name="approve" value="no" className="mini-reject">Reject</button></form></article>)}{pendingDeposits.map(x=><article className="approval-item" key={x.id}><div><b>Member deposit</b><small>{x.received_on} · {taka(x.amount_paisa)}</small></div><form action={reviewDeposit}><input type="hidden" name="id" value={x.id}/><button name="approve" value="yes" className="mini-approve">Approve</button><button name="approve" value="no" className="mini-reject">Reject</button></form></article>)}</div>}
  </section>}
  <section className="content-panel"><div className="panel-heading"><div><h2>Ledger</h2><p>Latest posted transactions · immutable entries</p></div></div>
   {ledger?.length?<div className="data-table"><div className="table-head"><span>Transaction</span><span>Month</span><span>Amount</span></div>{ledger.map(x=><div className="table-row" key={x.id}><b>{x.description}</b><span>{x.period_month}</span><strong className={Number(x.amount_paisa)<0?"negative":"positive"}>{taka(x.amount_paisa)}</strong></div>)}</div>:<p className="empty-copy">No approved transactions have been posted yet.</p>}
  </section>
 </div>;
}
