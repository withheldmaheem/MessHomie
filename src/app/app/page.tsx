import { EmptyState } from "@/components/empty-state";
import { ActionStateForm } from "@/components/action-state-form";
import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess, getUserMesses } from "@/lib/mess-context";
import { setActiveMess } from "./actions";
import { getVisibleModules } from "@/lib/modules";
import { formatPaisa } from "@/lib/finance";
import { ModuleIcon } from "@/components/module-icon";

function dhakaDateParts() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { today: `${get("year")}-${get("month")}-${get("day")}`, month: `${get("year")}-${get("month")}-01`, year: get("year"), monthNumber: get("month") };
}
function monthEnd(month: string) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
}
export default async function DashboardPage() {
  const [mess, messes] = await Promise.all([getCurrentMess(), getUserMesses()]);
  if (!mess) return <div className="page-stack"><section className="welcome-panel"><div><span className="eyebrow">WELCOME TO MESSHOMIE</span><h1>Start your shared living space.</h1><p>Create your first mess workspace or join one with an invitation.</p><div className="hero-actions"><Link href="/app/setup" className="primary-button">Create a mess <span>→</span></Link></div></div></section></div>;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { today, month } = dhakaDateParts();
  const end = monthEnd(month);
  const now = new Date().toISOString();
  const [mealResult, expenseResult, depositResult, todayMealResult, bazarResult, noticeResult, pollResult, eventResult, postResult] = await Promise.all([
    supabase.from("meal_entries").select("user_id,units_milli").eq("mess_id", mess.id).gte("meal_date", month).lte("meal_date", end),
    supabase.from("expenses").select("id,amount_paisa,category,description,split_policy").eq("mess_id", mess.id).eq("status", "approved").gte("incurred_on", month).lte("incurred_on", end),
    supabase.from("deposits").select("amount_paisa,member_user_id").eq("mess_id", mess.id).eq("status", "approved").eq("member_user_id", user.id).gte("received_on", month).lte("received_on", end),
    supabase.from("meal_entries").select("slot,units_milli").eq("mess_id", mess.id).eq("user_id", user.id).eq("meal_date", today),
    supabase.from("bazar_lists").select("id,title,assigned_to,needed_on").eq("mess_id", mess.id).eq("needed_on", today).eq("status", "open").limit(5),
    supabase.from("notices").select("id,title,priority,published_at").eq("mess_id", mess.id).order("published_at", { ascending: false }).limit(4),
    supabase.from("polls").select("id,question,closes_at").eq("mess_id", mess.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("events").select("id,title,starts_at,location").eq("mess_id", mess.id).gte("starts_at", now).order("starts_at").limit(4),
    supabase.from("feed_posts").select("id,body,created_at").eq("mess_id", mess.id).eq("visibility", "mess").order("created_at", { ascending: false }).limit(3),
  ]);
  const queryError = [mealResult, expenseResult, depositResult, todayMealResult, bazarResult, noticeResult, pollResult, eventResult, postResult].some((result) => result.error);
  if (queryError) throw new Error("Unable to load the mess dashboard");
  const meals = mealResult.data ?? [];
  const expenses = expenseResult.data ?? [];
  const deposits = depositResult.data ?? [];
  const expenseIds = expenses.map((item) => item.id);
  const { data: allocations, error: allocationError } = expenseIds.length
    ? await supabase.from("expense_allocations").select("allocated_paisa").eq("mess_id", mess.id).eq("user_id", user.id).in("expense_id", expenseIds)
    : { data: [], error: null };
  if (allocationError) throw new Error("Unable to load personal allocations");
  const weightedUnits = meals.reduce((sum, item) => sum + BigInt(item.units_milli), 0n);
  const myUnits = meals.filter((item) => item.user_id === user.id).reduce((sum, item) => sum + BigInt(item.units_milli), 0n);
  const approvedSpend = expenses.reduce((sum, item) => sum + BigInt(item.amount_paisa), 0n);
  const mealWeightedSpend = expenses.filter((item) => item.split_policy === "meal_weighted").reduce((sum, item) => sum + BigInt(item.amount_paisa), 0n);
  const depositsTotal = deposits.reduce((sum, item) => sum + BigInt(item.amount_paisa), 0n);
  const allocatedTotal = (allocations ?? []).reduce((sum, item) => sum + BigInt(item.allocated_paisa), 0n);
  const mealRate = weightedUnits > 0n ? mealWeightedSpend * 1000n / weightedUnits : 0n;
  const netBalance = depositsTotal - allocatedTotal;
  const todayMeals = todayMealResult.data ?? [];
  const slotStatus = (slot: string) => todayMeals.find((item) => item.slot === slot)?.units_milli ? "ON" : "OFF";
  const activePolls = (pollResult.data ?? []).filter((poll) => !poll.closes_at || new Date(poll.closes_at).getTime() > Date.now());
  const dateLabel = new Intl.DateTimeFormat("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "full" }).format(new Date());
  return <div className="page-stack">
    <section className="welcome-panel"><div><span className="eyebrow">YOUR MESS WORKSPACE · {dateLabel.toUpperCase()}</span><h1>Welcome back.</h1><p>{mess.name} · Your shared home, meals and accounts in one place.</p></div><div className="welcome-orbit" aria-hidden="true">M</div></section>
    {messes.length > 1 && <ActionStateForm action={setActiveMess} className="mess-switcher"><label htmlFor="mess_id">Active workspace</label><select id="mess_id" name="mess_id" defaultValue={mess.id}>{messes.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><SubmitButton className="secondary-button" type="submit">Switch</SubmitButton></ActionStateForm>}
    <section className="dashboard-metrics">
      <article className="metric-card"><span>Estimated meal rate</span><b>{formatPaisa(mealRate)}</b><small>Meal-weighted expenses ÷ weighted meals</small></article>
      <article className="metric-card"><span>My weighted meals</span><b>{(Number(myUnits) / 1000).toFixed(1)}</b><small>{meals.filter((item) => item.user_id === user.id).length} meal entries this month</small></article>
      <article className="metric-card"><span>My net balance</span><b className={netBalance >= 0n ? "positive" : "negative"}>{formatPaisa(netBalance)}</b><small>Approved deposits less allocated expenses</small></article>
      <article className="metric-card"><span>Approved shared spend</span><b>{formatPaisa(approvedSpend)}</b><small>{expenses.length} approved expense entries</small></article>
    </section>
    <section className="two-column">
      <div className="content-panel"><div className="panel-heading"><div><h2>Today’s meals</h2><p>{today} · your meal status</p></div><Link href="/app/meals" className="text-action">Manage →</Link></div>
        <div className="today-meals"><div><span>Lunch</span><b className={slotStatus("lunch")==="ON"?"positive":"muted"}>{slotStatus("lunch")}</b></div><div><span>Dinner</span><b className={slotStatus("dinner")==="ON"?"positive":"muted"}>{slotStatus("dinner")}</b></div><div><span>Breakfast</span><b className={slotStatus("breakfast")==="ON"?"positive":"muted"}>{slotStatus("breakfast")}</b></div></div>
      </div>
      <div className="content-panel"><div className="panel-heading"><div><h2>Today’s bazar duty</h2><p>Shopping assignments for today</p></div><Link href="/app/bazar" className="text-action">Open list →</Link></div>
        {bazarResult.data?.length ? bazarResult.data.map((item) => <div className="table-row" key={item.id}><b>{item.title}</b><span>{item.assigned_to === user.id ? "Assigned to you" : item.assigned_to ? "Assigned member" : "Unassigned"}</span><span>{item.needed_on}</span></div>) : <EmptyState title="Nothing here yet" description="No bazar duty is scheduled for today." />}
      </div>
    </section>
    <section className="two-column">
      <div className="content-panel"><div className="panel-heading"><div><h2>Important notices</h2><p>Latest announcements</p></div><Link href="/app/notices" className="text-action">All notices →</Link></div>
        {noticeResult.data?.length ? noticeResult.data.map((item) => <div className="notice-line" key={item.id}><span className="status-chip">{item.priority}</span><b>{item.title}</b></div>) : <EmptyState title="Nothing here yet" description="No notices yet." />}
      </div>
      <div className="content-panel"><div className="panel-heading"><div><h2>Active polls</h2><p>Member decisions</p></div><Link href="/app/polls" className="text-action">Vote →</Link></div>
        {activePolls.length ? activePolls.slice(0,4).map((item) => <div className="notice-line" key={item.id}><span className="status-chip">OPEN</span><b>{item.question}</b></div>) : <EmptyState title="Nothing here yet" description="No active polls." />}
      </div>
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Upcoming events</h2><p>Gatherings and shared activities</p></div><Link href="/app/events" className="text-action">View events →</Link></div>
      {eventResult.data?.length ? eventResult.data.map((event) => <div className="table-row" key={event.id}><b>{event.title}</b><span>{new Date(event.starts_at).toLocaleString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })}</span><span>{event.location ?? "—"}</span></div>) : <EmptyState title="Nothing here yet" description="No upcoming events." />}
    </section>
    <div className="section-heading"><div><span className="eyebrow">WORKSPACE</span><h2>Quick access</h2></div><span className="muted">Your role: {mess.role.replaceAll("_", " ")}</span></div>
    <section className="module-grid">{getVisibleModules(mess.role).filter((item) => !["overview", "manager", "owner"].includes(item.id)).slice(0,12).map((item) => <Link href={item.href} className="module-card" key={item.id}><span className="module-icon"><ModuleIcon name={item.icon} size={21} /></span><span className="module-title">{item.en}</span><span className="module-desc">{item.description}</span><span className="module-arrow" aria-hidden="true"><ModuleIcon name="arrow-up-right" size={16} /></span></Link>)}</section>
  </div>;
}
