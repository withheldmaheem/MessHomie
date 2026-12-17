import { LoadMoreLink } from "@/components/load-more-link";
import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createMaintenanceTicket, updateMaintenanceTicket } from "./actions";

export default async function MaintenancePage({ searchParams }: { searchParams: Promise<{ saved?: string; updated?: string; error?: string; before?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const params = await searchParams;
  let ticketQuery = supabase.from("maintenance_tickets").select("id,title,description,category,priority,status,reported_by,assigned_to,due_at,created_at")
    .eq("mess_id", mess.id).order("created_at", { ascending: false });
  if (params.before) ticketQuery = ticketQuery.lt("created_at", params.before);
  const { data: ticketRows, error } = await ticketQuery.limit(101);
  const tickets = (ticketRows ?? []).slice(0, 100);
  const hasMoreTickets = (ticketRows ?? []).length > 100;
  if (error) throw new Error("Unable to load maintenance requests");
  const canManage = ["owner", "first_manager", "second_manager"].includes(mess.role);
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · OPERATIONS</span><h1>Maintenance requests</h1><p className="muted">Report repairs and track progress transparently.</p></div><span className="module-icon large" aria-hidden="true">⚒</span></div>
    {params.saved && <PageNotice kind="success">Maintenance request submitted.</PageNotice>}
    {params.updated && <PageNotice kind="success">Request status updated.</PageNotice>}
    {params.error && <PageNotice kind="error">Could not complete the maintenance action.</PageNotice>}
    <section className="content-panel"><div className="panel-heading"><div><h2>Report a problem</h2><p>Describe what needs attention in your shared home.</p></div></div>
      <ActionStateForm id="create-form" action={createMaintenanceTicket} className="data-form">
        <label>Issue title<input name="title" required maxLength={140} placeholder="Bathroom tap is leaking"/></label>
        <label>Category<select name="category"><option value="plumbing">Plumbing</option><option value="electrical">Electrical</option><option value="appliance">Appliance</option><option value="cleaning">Cleaning</option><option value="safety">Safety</option><option value="general">General</option></select></label>
        <label>Priority<select name="priority"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
        <label className="form-wide">Details<textarea name="description" rows={3} maxLength={3000} placeholder="Add details that will help resolve the issue."/></label>
        <SubmitButton className="primary-button" type="submit">Submit request</SubmitButton>
      </ActionStateForm>
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Request tracker</h2><p>{tickets?.length ?? 0} requests recorded</p></div></div>
      {tickets?.length ? tickets.map((ticket) => <article className="ticket-item" key={ticket.id}>
        <div className="ticket-heading"><div><b>{ticket.title}</b><p>{ticket.category} · {ticket.priority} · {new Date(ticket.created_at).toLocaleDateString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })}</p></div><span className="status-chip">{ticket.status.replaceAll("_", " ")}</span></div>
        {ticket.description && <p className="muted">{ticket.description}</p>}
        {canManage && <ActionStateForm action={updateMaintenanceTicket} className="ticket-update"><input type="hidden" name="id" value={ticket.id}/><label>Update status<select name="status" defaultValue={ticket.status}><option value="open">Open</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label><SubmitButton className="secondary-button" type="submit">Save status</SubmitButton></ActionStateForm>}
      </article>) : <EmptyState title="Nothing here yet" description="No maintenance requests. The home is all good for now." actionHref="#create-form" actionLabel="Report a problem" />}
      {hasMoreTickets&&tickets.length>0&&<LoadMoreLink href={"/app/maintenance?before="+encodeURIComponent(tickets[tickets.length-1].created_at)} label="Load older requests"/>}
    </section>
  </div>;
}
