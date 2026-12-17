import { EmptyState } from "@/components/empty-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";

export default async function ManagerPage() {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  if (!["owner", "first_manager", "second_manager"].includes(mess.role)) redirect("/app?error=manager-only");
  const supabase = await createClient();
  const [{ data: expenses, error: expenseError }, { data: deposits, error: depositError }, { data: leaves, error: leaveError }, { data: tickets, error: ticketError }, { data: members, error: memberError }] = await Promise.all([
    supabase.from("expenses").select("id,amount_paisa,description,submitted_by").eq("mess_id", mess.id).eq("status", "pending"),
    supabase.from("deposits").select("id,amount_paisa,submitted_by").eq("mess_id", mess.id).eq("status", "pending"),
    supabase.from("leave_requests").select("id,starts_on,ends_on,user_id").eq("mess_id", mess.id).eq("status", "pending"),
    supabase.from("maintenance_tickets").select("id,title,priority").eq("mess_id", mess.id).in("status", ["open", "in_progress", "blocked"]),
    supabase.from("mess_memberships").select("user_id").eq("mess_id", mess.id).eq("status", "active"),
  ]);
  if (expenseError || depositError || leaveError || ticketError || memberError) throw new Error("Unable to load manager dashboard");
  const { data: { user } } = await supabase.auth.getUser();
  const reviewableExpenses = (expenses ?? []).filter((item) => item.submitted_by !== user?.id);
  const reviewableDeposits = (deposits ?? []).filter((item) => item.submitted_by !== user?.id);
  const tasks = reviewableExpenses.length + reviewableDeposits.length + (leaves ?? []).filter((item) => item.user_id !== user?.id).length;
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · MANAGEMENT</span><h1>Manager dashboard</h1><p className="muted">Operational overview and review queues for this mess.</p></div><span className="module-icon large" aria-hidden="true">⌂</span></div>
    <section className="manager-stats">
      <article className="manager-stat"><span>Reviewable approvals</span><b>{tasks}</b><small>Excludes your own submissions</small></article>
      <article className="manager-stat"><span>Open maintenance</span><b>{tickets?.length ?? 0}</b><small>Requests needing attention</small></article>
      <article className="manager-stat"><span>Active members</span><b>{members?.length ?? 0}</b><small>Current tenant membership</small></article>
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Approval queue</h2><p>Maker-checker applies to every finance decision.</p></div><span className="status-chip">{tasks} pending</span></div>
      <div className="manager-links"><Link href="/app/finance">Review expenses and deposits <span>→</span></Link><Link href="/app/leave">Review leave requests <span>→</span></Link><Link href="/app/disputes">Resolve member disputes <span>→</span></Link></div>
      {tasks === 0 && <EmptyState title="Nothing here yet" description="No approval is waiting for your review." />}
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Maintenance queue</h2><p>Open and active repair requests.</p></div><Link href="/app/maintenance" className="text-action">Open tracker →</Link></div>
      {tickets?.length ? tickets.slice(0,8).map((ticket) => <div className="table-row" key={ticket.id}><b>{ticket.title}</b><span>{ticket.priority}</span><span>{ticket.id.slice(0,8)}</span></div>) : <EmptyState title="Nothing here yet" description="No open maintenance tickets." />}
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Management shortcuts</h2><p>Common daily tasks.</p></div></div>
      <div className="manager-links"><Link href="/app/meals">Review today’s meals <span>→</span></Link><Link href="/app/bazar">Coordinate bazar <span>→</span></Link><Link href="/app/notices">Publish a notice <span>→</span></Link><Link href="/app/budget">Update monthly budget <span>→</span></Link><Link href="/app/bills">Track due bills <span>→</span></Link></div>
    </section>
  </div>;
}
