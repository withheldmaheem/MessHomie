import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { saveBudget } from "./actions";

function taka(value: string | number | bigint) {
  return (Number(BigInt(value)) / 100).toLocaleString("en-BD", { style: "currency", currency: "BDT" });
}
function currentMonth() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).format(new Date());
  return p + "-01";
}
export default async function BudgetPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const month = currentMonth();
  const supabase = await createClient();
  const { data: budgets, error } = await supabase.from("budgets").select("id,month_start,category,planned_amount_paisa,created_at")
    .eq("mess_id", mess.id).eq("month_start", month).order("category");
  if (error) throw new Error("Unable to load budget plan");
  const params = await searchParams;
  const canManage = ["owner", "first_manager", "second_manager"].includes(mess.role);
  const total = (budgets ?? []).reduce((sum, item) => sum + BigInt(item.planned_amount_paisa), 0n);
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · FINANCIAL PLANNING</span><h1>Budget planner</h1><p className="muted">Set category budgets in integer paisa for accurate tracking.</p></div><span className="module-icon large">▥</span></div>
    {params.saved && <p className="notice-success" role="status">Budget saved.</p>}
    {params.error && <p className="notice-error" role="alert">Could not save this budget. Check your role and amount.</p>}
    {canManage && <section className="content-panel"><div className="panel-heading"><div><h2>Plan a category</h2><p>Budget month: {month}</p></div></div>
      <form action={saveBudget} className="data-form">
        <input type="hidden" name="month_start" value={month}/>
        <label>Category<input name="category" required maxLength={60} placeholder="Groceries"/></label>
        <label>Planned amount (৳)<input name="amount" inputMode="decimal" required placeholder="12000.00"/></label>
        <button className="primary-button" type="submit">Save budget</button>
      </form>
    </section>}
    <section className="content-panel"><div className="panel-heading"><div><h2>This month’s plan</h2><p>{budgets?.length ?? 0} categories</p></div><span className="status-chip">{taka(total)}</span></div>
      {budgets?.length ? budgets.map((item) => <div className="table-row" key={item.id}><b>{item.category}</b><span>{month}</span><strong>{taka(item.planned_amount_paisa)}</strong></div>) : <p className="empty-copy">No category budgets have been set for this month.</p>}
    </section>
  </div>;
}
