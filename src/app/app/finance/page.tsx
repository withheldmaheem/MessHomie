import { LoadMoreLink } from "@/components/load-more-link";
import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { formatPaisa } from "@/lib/finance";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createAccount, submitExpense, submitDeposit, reviewExpense, reviewDeposit, freezeMonth, reopenMonth, generateSettlement, recordSettlementPayment, saveExpenseCustomWeights } from "./actions";

function todayDhaka(){const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v=(k:string)=>p.find(x=>x.type===k)?.value??"";return `${v("year")}-${v("month")}-${v("day")}`;}
function taka(paisa:string|number|bigint){return formatPaisa(BigInt(paisa));}
export default async function FinancePage({searchParams}:{searchParams:Promise<{saved?:string;reviewed?:string;weightsSaved?:string;error?:string;expensesBefore?:string;depositsBefore?:string;ledgerBefore?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 const supabase=await createClient();const params=await searchParams;
 let expenseQuery=supabase.from("expenses").select("id,amount_paisa,category,description,incurred_on,status,submitted_by,split_policy,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false});if(params.expensesBefore)expenseQuery=expenseQuery.lt("created_at",params.expensesBefore);
 let depositQuery=supabase.from("deposits").select("id,amount_paisa,received_on,status,member_user_id,reference,submitted_by,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false});if(params.depositsBefore)depositQuery=depositQuery.lt("created_at",params.depositsBefore);
 let ledgerQuery=supabase.from("ledger_entries").select("id,kind,amount_paisa,description,period_month,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false});if(params.ledgerBefore)ledgerQuery=ledgerQuery.lt("created_at",params.ledgerBefore);
 const [{data:accounts,error:aErr},{data:expenseRows,error:eErr},{data:depositRows,error:dErr},{data:ledgerRows,error:lErr},{data:{user}}]=await Promise.all([
  supabase.from("mess_accounts").select("id,name,kind,is_reserve").eq("mess_id",mess.id).order("created_at"),
  expenseQuery.limit(31),
  depositQuery.limit(31),
  ledgerQuery.limit(31),
  supabase.auth.getUser()
 ]);
 if(aErr||eErr||dErr||lErr)throw new Error("Unable to load finance records");
 const expenses=(expenseRows??[]).slice(0,30);const hasMoreExpenses=(expenseRows??[]).length>30;
 const deposits=(depositRows??[]).slice(0,30);const hasMoreDeposits=(depositRows??[]).length>30;
 const ledger=(ledgerRows??[]).slice(0,30);const hasMoreLedger=(ledgerRows??[]).length>30;
 const month=todayDhaka().slice(0,7)+"-01";
 const {data:period}=await supabase.from("month_periods").select("id,status").eq("mess_id",mess.id).eq("month_start",month).maybeSingle();
 const [{data:settlements},{data:transfers}]=period?await Promise.all([
  supabase.from("settlements").select("user_id,net_amount_paisa").eq("mess_id",mess.id).eq("month_period_id",period.id),
  supabase.from("settlement_transfers").select("id,from_user_id,to_user_id,amount_paisa,status,payment_reference").eq("mess_id",mess.id).eq("month_period_id",period.id).order("created_at")
 ]):[{data:[]},{data:[]}];
 const transferUsers=[...new Set((transfers??[]).flatMap(t=>[t.from_user_id,t.to_user_id].filter((id):id is string=>Boolean(id))))];
 const {data:transferProfiles}=transferUsers.length?await supabase.from("profiles").select("id,display_name").in("id",transferUsers):{data:[]};
 const transferName=(id:string|null)=>id===null?"Common fund":transferProfiles?.find(p=>p.id===id)?.display_name||"Member";
 const canManage=["owner","first_manager","second_manager"].includes(mess.role);
 const {data:activeMembers}=canManage?await supabase.from("mess_memberships").select("user_id,profiles(display_name)").eq("mess_id",mess.id).eq("status","active").order("joined_at"):{data:[]};
 const customExpenseIds=(expenses??[]).filter(x=>x.status==="pending"&&x.submitted_by!==user?.id&&x.split_policy==="custom").map(x=>x.id);
 const {error:customSchemaError}=await supabase.from("expense_custom_weights").select("expense_id").eq("mess_id",mess.id).limit(1);
 let customAllocationAvailable=!customSchemaError;
 let customWeights:{expense_id:string;user_id:string;weight_milli:number}[]=[];
 if(canManage&&customAllocationAvailable&&customExpenseIds.length){
  const result=await supabase.from("expense_custom_weights").select("expense_id,user_id,weight_milli").in("expense_id",customExpenseIds);
  if(result.error)customAllocationAvailable=false;
  else customWeights=(result.data??[]) as typeof customWeights;
 }
 const weightFor=(expenseId:string,userId:string)=>customWeights.find(w=>w.expense_id===expenseId&&w.user_id===userId)?.weight_milli??"";
 const pendingExpenses=(expenses??[]).filter(x=>x.status==="pending"&&x.submitted_by!==user?.id);
 const pendingDeposits=(deposits??[]).filter(x=>x.status==="pending"&&x.submitted_by!==user?.id);
 return <div className="page-stack">
  <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · BDT</span><h1>Finance</h1><p className="muted">All amounts are stored as integer paisa. Approved records post to the append-only ledger.</p></div><span className="module-icon large">৳</span></div>
  {params.saved&&<PageNotice kind="success">Record saved.</PageNotice>}{params.weightsSaved&&<PageNotice kind="success">Custom allocation weights saved.</PageNotice>}{params.reviewed&&<PageNotice kind="success">Decision recorded.</PageNotice>}{params.error==="custom-unavailable"&&<PageNotice kind="error">Custom allocations are not enabled on this database yet. Choose equal or meal-weighted splitting until the database update is applied.</PageNotice>}{params.error&&params.error!=="custom-unavailable"&&<PageNotice kind="error">The operation could not be completed. Verify your permission, amount and accounting period.</PageNotice>}{!customAllocationAvailable&&<PageNotice kind="error">Custom expense allocation is temporarily unavailable until the database update is applied. Other finance operations remain available.</PageNotice>}
  {canManage&&<section className="content-panel"><div className="panel-heading"><div><h2>Manage accounts</h2><p>Cash, bank and mobile wallet accounts.</p></div></div>
   <div className="account-pills">{accounts?.map(a=><span key={a.id} className="account-pill">{a.name} · {a.kind}{a.is_reserve?" · Reserve":""}</span>)}</div>
   <ActionStateForm action={createAccount} className="data-form compact-form"><label>Account name<input name="name" required minLength={2} maxLength={60} placeholder="Cash box"/></label><label>Type<select name="kind"><option value="cash">Cash</option><option value="bank">Bank</option><option value="mobile_wallet">Mobile wallet</option></select></label><label>Fund type<select name="is_reserve"><option value="no">Common fund</option><option value="yes">Reserve fund</option></select></label><SubmitButton className="primary-button" type="submit">Add account</SubmitButton></ActionStateForm>
  </section>}
  <section className="two-column">
   <div className="content-panel"><div className="panel-heading"><div><h2>Submit expense</h2><p>Requires a second-person review before posting.</p></div></div>
    {accounts?.length?<ActionStateForm action={submitExpense} className="data-form single-form"><label>Account<select name="account_id" required>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Amount (৳)<input name="amount" inputMode="decimal" placeholder="250.00" required/></label><label>Category<input name="category" required maxLength={50} placeholder="Groceries"/></label><label>Description<input name="description" required maxLength={240} placeholder="Rice and vegetables"/></label><label>Date<input name="incurred_on" type="date" defaultValue={todayDhaka()} required/></label><label>Split policy<select name="split_policy"><option value="equal">Equal share</option><option value="meal_weighted">Meal weighted</option>{customAllocationAvailable&&<option value="custom">Custom member weights (manager configures before approval)</option>}</select></label><SubmitButton className="primary-button" type="submit">Submit for review</SubmitButton></ActionStateForm>:<p className="empty-copy">An Owner or Manager must add a finance account first.</p>}
   </div>
   <div className="content-panel"><div className="panel-heading"><div><h2>Record deposit</h2><p>Deposits are posted only after review.</p></div></div>
    {accounts?.length?<ActionStateForm action={submitDeposit} className="data-form single-form"><label>Account<select name="account_id" required>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Amount (৳)<input name="amount" inputMode="decimal" placeholder="1000.00" required/></label><label>Received date<input name="received_on" type="date" defaultValue={todayDhaka()} required/></label><label>Reference (optional)<input name="reference" maxLength={100} placeholder="Transaction note"/></label><SubmitButton className="primary-button" type="submit">Submit deposit</SubmitButton></ActionStateForm>:<p className="empty-copy">Add an account before recording deposits.</p>}
   </div>
  </section>
  {canManage&&<section className="content-panel"><div className="panel-heading"><div><h2>Pending approvals</h2><p>Maker-checker: you cannot approve your own submission.</p></div></div>
   {[...pendingExpenses.map(x=>({...x,kind:"Expense"})),...pendingDeposits.map(x=>({...x,kind:"Deposit"}))].length===0?<EmptyState title="Nothing here yet" description="No items awaiting your review." />:
   <div className="approval-list">{pendingExpenses.map(x=><article className="approval-item" key={x.id}><div><b>{x.description}</b><small>{x.category} · {x.incurred_on} · {taka(x.amount_paisa)}</small></div>{x.split_policy==="custom"&&customAllocationAvailable&&<ActionStateForm action={saveExpenseCustomWeights} className="data-form compact-form"><input type="hidden" name="id" value={x.id}/><p>Custom split: enter positive integer weights. Leave a member blank to exclude them.</p>{(activeMembers??[]).map(m=>{const profile=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return <label key={m.user_id}>{profile?.display_name||"Member"}<input name={`weight_${m.user_id}`} type="number" min="1" max="1000000000" step="1" defaultValue={weightFor(x.id,m.user_id)} placeholder="Weight"/></label>;})}<SubmitButton className="secondary-button" type="submit">Save allocation weights</SubmitButton></ActionStateForm>}{x.split_policy==="custom"&&!customAllocationAvailable&&<PageNotice kind="error">Cannot approve this custom split until the database update is applied.</PageNotice>}<ActionStateForm action={reviewExpense}><input type="hidden" name="id" value={x.id}/>{(x.split_policy!=="custom"||customAllocationAvailable)&&<SubmitButton name="approve" value="yes" className="mini-approve">Approve</SubmitButton>}<ConfirmSubmit label="Reject" confirmLabel="Confirm rejection" prompt="Reject this expense? The submitter will need to correct and resubmit it." className="mini-reject" name="approve" value="no"/></ActionStateForm></article>)}{pendingDeposits.map(x=><article className="approval-item" key={x.id}><div><b>Member deposit</b><small>{x.received_on} · {taka(x.amount_paisa)}</small></div><ActionStateForm action={reviewDeposit}><input type="hidden" name="id" value={x.id}/><SubmitButton name="approve" value="yes" className="mini-approve">Approve</SubmitButton><ConfirmSubmit label="Reject" confirmLabel="Confirm rejection" prompt="Reject this deposit?" className="mini-reject" name="approve" value="no"/></ActionStateForm></article>)}</div>}
   {hasMoreExpenses&&expenses.length>0&&<LoadMoreLink href={"/app/finance?expensesBefore="+encodeURIComponent(expenses[expenses.length-1].created_at)} label="Load older expenses"/>}
   {hasMoreDeposits&&deposits.length>0&&<LoadMoreLink href={"/app/finance?depositsBefore="+encodeURIComponent(deposits[deposits.length-1].created_at)} label="Load older deposits"/>}
  </section>}
  <section className="content-panel"><div className="panel-heading"><div><h2>Ledger</h2><p>Latest posted transactions · immutable entries</p></div></div>
   {ledger?.length?<div className="data-table"><div className="table-head"><span>Transaction</span><span>Month</span><span>Amount</span></div>{ledger.map(x=><div className="table-row" key={x.id}><b>{x.description}</b><span>{x.period_month}</span><strong className={Number(x.amount_paisa)<0?"negative":"positive"}>{taka(x.amount_paisa)}</strong></div>)}</div>:<EmptyState title="Nothing here yet" description="No approved transactions have been posted yet." />}
   {hasMoreLedger&&ledger.length>0&&<LoadMoreLink href={"/app/finance?ledgerBefore="+encodeURIComponent(ledger[ledger.length-1].created_at)} label="Load older ledger entries"/>}
  </section>

  <section className="content-panel"><div className="panel-heading"><div><h2>Monthly reconciliation · {month}</h2><p>Freeze stops new meal edits and finance approvals. Settlement is generated from approved deposits and expense allocations.</p></div><span className="status-chip">{period?.status??"open"}</span></div>
   {mess.role==="owner"&&!period&&<ActionStateForm action={freezeMonth} className="data-form compact-form"><input type="hidden" name="month_start" value={month}/><p>No period has been frozen for this month.</p><ConfirmSubmit label="Freeze month for reconciliation" confirmLabel="Confirm freeze" prompt="Freeze this month? New meal edits and finance approvals will be stopped." className="primary-button"/></ActionStateForm>}
   {mess.role==="owner"&&period?.status==="open"&&<ActionStateForm action={freezeMonth} className="data-form compact-form"><input type="hidden" name="month_start" value={month}/><SubmitButton className="primary-button" type="submit">Freeze month for reconciliation</SubmitButton></ActionStateForm>}
   {mess.role==="owner"&&period?.status==="frozen"&&(settlements??[]).length===0&&<><ActionStateForm action={generateSettlement} className="data-form compact-form"><input type="hidden" name="month_start" value={month}/><label>Common-fund account<select name="account_id" required>{(accounts??[]).filter(a=>!a.is_reserve).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><SubmitButton className="primary-button" type="submit">Generate settlement plan</SubmitButton></ActionStateForm><ActionStateForm action={reopenMonth} className="data-form compact-form"><input type="hidden" name="month_start" value={month}/><label>Reason to reopen<input name="reason" minLength={10} maxLength={500} required/></label><ConfirmSubmit label="Reopen month" confirmLabel="Confirm reopen" prompt="Reopen this accounting month? This changes its reconciliation state." className="secondary-button"/></ActionStateForm></>}
   {(settlements??[]).length>0&&<><div className="data-table"><div className="table-head"><span>Member</span><span>Net position</span><span>BDT</span></div>{settlements!.map(s=><div className="table-row" key={s.user_id}><b>{transferName(s.user_id)}</b><span>{BigInt(s.net_amount_paisa)>=0n?"Credit":"Due"}</span><strong className={BigInt(s.net_amount_paisa)>=0n?"positive":"negative"}>{taka(s.net_amount_paisa)}</strong></div>)}</div>
    <h3>Settlement transfers</h3>{(transfers??[]).map(t=><article className="approval-item" key={t.id}><div><b>{transferName(t.from_user_id)} → {transferName(t.to_user_id)}</b><small>{taka(t.amount_paisa)} · {t.status}</small></div>{t.status==="pending"&&canManage&&<ActionStateForm action={recordSettlementPayment}><input type="hidden" name="transfer_id" value={t.id}/><label>Reference<input name="reference" maxLength={120}/></label><SubmitButton className="mini-approve" type="submit">Record payment</SubmitButton></ActionStateForm>}</article>)}</>}
   {period?.status==="settled"&&<p className="notice-success">Monthly settlement plan generated. The month is closed to normal edits.</p>}
  </section>
 </div>;
}
