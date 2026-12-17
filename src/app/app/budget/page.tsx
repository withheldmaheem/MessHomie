import { PageNotice } from "@/components/page-notice";
import { EmptyState } from "@/components/empty-state";
import { ActionStateForm } from "@/components/action-state-form";
import { formatPaisa } from "@/lib/finance";
import { SubmitButton } from "@/components/submit-button";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { saveBudget } from "./actions";

function taka(value: string | number | bigint) {
  return formatPaisa(BigInt(value));
}
function currentMonth() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).format(new Date());
  return p + "-01";
}
export default async function BudgetPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; month?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const params = await searchParams;
  const month = params.month && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month) ? `${params.month}-01` : currentMonth();
  const supabase = await createClient();
  const nextMonth = new Date(`${month}T00:00:00.000Z`); nextMonth.setUTCMonth(nextMonth.getUTCMonth()+1); const monthEnd=nextMonth.toISOString().slice(0,10);
  const { data: budgets, error } = await supabase.from("budgets").select("id,month_start,category,planned_amount_paisa,created_at")
    .eq("mess_id", mess.id).eq("month_start", month).order("category");
  if (error) throw new Error("Unable to load budget plan");
  const {data:approvedExpenses,error:expenseError}=await supabase.from("expenses").select("category,amount_paisa")
    .eq("mess_id",mess.id).eq("status","approved").gte("incurred_on",month).lt("incurred_on",monthEnd);
  if(expenseError)throw new Error("Unable to load approved spending");
  const actualByCategory=new Map<string,bigint>();
  for(const expense of approvedExpenses??[])actualByCategory.set(expense.category,(actualByCategory.get(expense.category)??0n)+BigInt(expense.amount_paisa));
  const canManage = ["owner", "first_manager", "second_manager"].includes(mess.role);
  const total = (budgets ?? []).reduce((sum, item) => sum + BigInt(item.planned_amount_paisa), 0n);
  const actualTotal=(approvedExpenses??[]).reduce((sum,item)=>sum+BigInt(item.amount_paisa),0n);
  const budgetedCategories=new Set((budgets??[]).map(item=>item.category));
  const unbudgetedActuals=[...actualByCategory.entries()].filter(([category])=>!budgetedCategories.has(category));
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · FINANCIAL PLANNING</span><h1>Budget planner</h1><p className="muted">Compare planned category limits with approved expenses, using integer paisa.</p></div><span className="module-icon large" aria-hidden="true">▥</span></div>
    {params.saved && <PageNotice kind="success">Budget saved.</PageNotice>}
    {params.error && <PageNotice kind="error">Could not save this budget. Check your role and amount.</PageNotice>}
    <form method="get" className="data-form compact-form"><label>View month<input type="month" name="month" defaultValue={month.slice(0,7)} required/></label><SubmitButton className="secondary-button" type="submit">View budget</SubmitButton></form>
    {canManage && <section className="content-panel"><div className="panel-heading"><div><h2>Plan a category</h2><p>Budget month: {month}</p></div></div>
      
      <ActionStateForm id="create-form" action={saveBudget} className="data-form">
        <input type="hidden" name="month_start" value={month}/>
        <label>Category<input name="category" required maxLength={60} placeholder="Groceries"/></label>
        <label>Planned amount (৳)<input name="amount" inputMode="decimal" required placeholder="12000.00"/></label>
        <SubmitButton className="primary-button" type="submit">Save budget</SubmitButton>
      </ActionStateForm>
    </section>}
    <section className="content-panel"><div className="panel-heading"><div><h2>This month’s plan</h2><p>{budgets?.length ?? 0} categories</p></div><span className="status-chip">Plan {taka(total)} · Actual {taka(actualTotal)}</span></div>
      {budgets?.length ? budgets.map((item) => <div className="table-row" key={item.id}><b>{item.category}</b><span>Plan {taka(item.planned_amount_paisa)} · Actual {taka(actualByCategory.get(item.category)??0n)}</span><strong className={(BigInt(item.planned_amount_paisa)-(actualByCategory.get(item.category)??0n))<0n?"negative":"positive"}>{(BigInt(item.planned_amount_paisa)-(actualByCategory.get(item.category)??0n))<0n?"Over ":"Remaining "}{taka(BigInt(item.planned_amount_paisa)-(actualByCategory.get(item.category)??0n))}</strong></div>) : <EmptyState title="Nothing here yet" description="No category budgets have been set for this month." actionHref="#create-form" actionLabel="Set a category budget" />}
      {unbudgetedActuals.length>0&&<><h3>Approved spending without a budget</h3>{unbudgetedActuals.map(([category,actual])=><div className="table-row" key={category}><b>{category}</b><span>Unbudgeted actual</span><strong>{taka(actual)}</strong></div>)}</>}
    </section>
  </div>;
}
