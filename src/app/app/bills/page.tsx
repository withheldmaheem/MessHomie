import { LoadMoreLink } from "@/components/load-more-link";
import { PageNotice } from "@/components/page-notice";
import { EmptyState } from "@/components/empty-state";
import { ActionStateForm } from "@/components/action-state-form";
import { formatPaisa } from "@/lib/finance";
import { SubmitButton } from "@/components/submit-button";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createBillReminder, updateBillStatus } from "./actions";

function taka(value: string | number | bigint | null) {
  if (value === null) return "Amount not specified";
  return formatPaisa(BigInt(value));
}
export default async function BillsPage({ searchParams }: { searchParams: Promise<{ saved?: string; updated?: string; error?: string; after?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const params = await searchParams;
  type BillRow = {
    id: string; title: string; amount_paisa: string | number | null;
    due_at: string; assigned_to: string | null; status: string; created_at: string;
    recurrence_frequency?: string | null; recurrence_until?: string | null;
  };
  const baseBillColumns = "id,title,amount_paisa,due_at,assigned_to,status,created_at";
  let recurrenceAvailable = true;
  let bills: BillRow[] | null = null;
  let error: { code: string; message: string } | null = null;
  let billQuery = supabase.from("bill_reminders").select(baseBillColumns + ",recurrence_frequency,recurrence_until")
    .eq("mess_id", mess.id).order("due_at", { ascending: true });
  if (params.after) billQuery = billQuery.gt("due_at", params.after);
  const initial = await billQuery.limit(101);
  bills = initial.data as BillRow[] | null;
  let hasMoreBills = (bills?.length ?? 0) > 100;
  bills = bills?.slice(0, 100) ?? null;
  error = initial.error;
  if (error && ["PGRST204", "42703"].includes(error.code) && /recurrence_frequency|recurrence_until/i.test(error.message)) {
    recurrenceAvailable = false;
    let fallbackQuery = supabase.from("bill_reminders").select(baseBillColumns).eq("mess_id", mess.id).order("due_at", { ascending: true });
    if (params.after) fallbackQuery = fallbackQuery.gt("due_at", params.after);
    const fallback = await fallbackQuery.limit(101);
    bills = fallback.data as BillRow[] | null;
    hasMoreBills = (bills?.length ?? 0) > 100;
    bills = bills?.slice(0, 100) ?? null;
    error = fallback.error;
  }
  if (error) throw new Error("Unable to load bill reminders");
  const canManage = ["owner", "first_manager", "second_manager"].includes(mess.role);
  const {data:members}=canManage?await supabase.from("mess_memberships").select("user_id,profiles(display_name)")
    .eq("mess_id",mess.id).eq("status","active").order("joined_at"):{data:[]};
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · DUE DATES</span><h1>Bill reminders</h1><p className="muted">Track rent, electricity, gas, internet and other recurring bills.</p></div><span className="module-icon large" aria-hidden="true">◷</span></div>
    {params.saved && <PageNotice kind="success">Bill reminder created.</PageNotice>}
    {params.updated && <PageNotice kind="success">Bill status updated.</PageNotice>}
    {params.error === "recurrence-unavailable" && <PageNotice kind="error">Recurring bills are not enabled on this database yet. One-time reminders remain available.</PageNotice>}{params.error && params.error !== "recurrence-unavailable" && <PageNotice kind="error">Could not complete the bill reminder action.</PageNotice>}
    {!recurrenceAvailable && <PageNotice kind="error">Recurring scheduling is temporarily unavailable until the database update is applied. Existing and new one-time reminders are supported.</PageNotice>}
    {canManage && <section className="content-panel"><div className="panel-heading"><div><h2>Add a reminder</h2><p>Due time is interpreted in Asia/Dhaka.</p></div></div>
      <ActionStateForm id="create-form" action={createBillReminder} className="data-form">
        <label>Bill name<input name="title" required maxLength={120} placeholder="Monthly internet bill"/></label>
        <label>Amount (৳)<input name="amount" inputMode="decimal" placeholder="1500.00"/></label>
        <label>Due at<input name="due_at" type="datetime-local" required/></label>
        {recurrenceAvailable && <><label>Repeat<select name="recurrence_frequency"><option value="none">Does not repeat</option><option value="monthly">Monthly</option><option value="quarterly">Every 3 months</option><option value="yearly">Yearly</option></select></label>
        <label>Repeat until (optional)<input name="recurrence_until" type="date"/></label></>}
        <label>Assign to (optional)<select name="assigned_to"><option value="">Managers</option>{(members??[]).map(member=>{const profile=Array.isArray(member.profiles)?member.profiles[0]:member.profiles;return <option key={member.user_id} value={member.user_id}>{profile?.display_name||"Member"}</option>;})}</select></label>
        <SubmitButton className="primary-button" type="submit">Create reminder</SubmitButton>
      </ActionStateForm>
    </section>}
    <section className="content-panel"><div className="panel-heading"><div><h2>Upcoming and previous bills</h2><p>{bills?.length ?? 0} reminders</p></div></div>
      {bills?.length ? bills.map((bill) => <article className="ticket-item" key={bill.id}>
        <div className="ticket-heading"><div><b>{bill.title}</b><p>{new Date(bill.due_at).toLocaleString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })} · {taka(bill.amount_paisa)}</p></div><span className="status-chip">{bill.status}{recurrenceAvailable && bill.recurrence_frequency!=="none"?` · ${bill.recurrence_frequency}`:""}</span></div>
        {canManage && <ActionStateForm action={updateBillStatus} className="ticket-update"><input type="hidden" name="id" value={bill.id}/><label>Status<select name="status" defaultValue={bill.status}><option value="pending">Pending</option><option value="paid">Paid</option><option value="dismissed">Dismissed</option></select></label><SubmitButton className="secondary-button" type="submit">Update</SubmitButton></ActionStateForm>}
      </article>) : <EmptyState title="Nothing here yet" description="No bills scheduled yet." actionHref="#create-form" actionLabel="Add a bill reminder" />}
      {hasMoreBills&&bills?.length&&<LoadMoreLink href={"/app/bills?after="+encodeURIComponent(bills[bills.length-1].due_at)} label="Load more bills"/>}
    </section>
  </div>;
}
