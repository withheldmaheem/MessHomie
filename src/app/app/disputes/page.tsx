import { LoadMoreLink } from "@/components/load-more-link";
import { PageNotice } from "@/components/page-notice";
import { EmptyState } from "@/components/empty-state";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { openDispute, reviewDispute } from "./actions";

export default async function DisputesPage({ searchParams }: { searchParams: Promise<{ saved?: string; reviewed?: string; error?: string; before?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const params = await searchParams;
  let disputeQuery = supabase.from("disputes").select("id,opened_by,subject,details,related_entity_type,related_entity_id,status,resolution,created_at")
    .eq("mess_id", mess.id).order("created_at", { ascending: false });
  if (params.before) disputeQuery = disputeQuery.lt("created_at", params.before);
  const [{ data: disputeRows, error }, { data: { user } }] = await Promise.all([
    disputeQuery.limit(101),
    supabase.auth.getUser(),
  ]);
  if (error) throw new Error("Unable to load account disputes");
  const hasMoreDisputes = (disputeRows ?? []).length > 100;
  const disputes = (disputeRows ?? []).slice(0, 100);
  const canReview = ["owner", "first_manager", "second_manager"].includes(mess.role);
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · ACCOUNTABILITY</span><h1>Disputes & corrections</h1><p className="muted">Raise questions about records and keep the resolution history visible.</p></div><span className="module-icon large" aria-hidden="true">⚖</span></div>
    {params.saved && <PageNotice kind="success">Your dispute has been submitted.</PageNotice>}
    {params.reviewed && <PageNotice kind="success">Dispute review saved.</PageNotice>}
    {params.error && <PageNotice kind="error">Could not complete this dispute action.</PageNotice>}
    <section className="content-panel"><div className="panel-heading"><div><h2>Open a dispute</h2><p>Describe the issue; never edit a posted ledger record directly.</p></div></div>
      <ActionStateForm id="create-form" action={openDispute} className="data-form">
        <label className="form-wide">Subject<input name="subject" required minLength={4} maxLength={160} placeholder="Meal charge for 12 December looks incorrect"/></label>
        <label>Related record type<input name="related_entity_type" maxLength={40} placeholder="expense / meal / deposit"/></label>
        <label>Record reference<input name="related_entity_id" maxLength={100} placeholder="Optional record ID"/></label>
        <label className="form-wide">Details<textarea name="details" rows={4} required minLength={10} maxLength={5000} placeholder="Explain what you believe is incorrect and why."/></label>
        <SubmitButton className="primary-button" type="submit">Submit dispute</SubmitButton>
      </ActionStateForm>
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Dispute history</h2><p>{disputes?.length ?? 0} records</p></div></div>
      {disputes.length ? disputes.map((item) => <article className="ticket-item" key={item.id}>
        <div className="ticket-heading"><div><b>{item.subject}</b><p>{new Date(item.created_at).toLocaleString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })} · {item.opened_by === user?.id ? "Opened by you" : "Mess member"}</p></div><span className="status-chip">{item.status.replaceAll("_", " ")}</span></div>
        <p className="muted">{item.details}</p>
        {item.resolution && <div className="resolution-note"><b>Resolution</b><p>{item.resolution}</p></div>}
        {canReview && !["resolved", "dismissed"].includes(item.status) && <ActionStateForm action={reviewDispute} className="data-form">
          <input type="hidden" name="id" value={item.id}/>
          <label>Decision<select name="status" defaultValue={item.status === "open" ? "under_review" : item.status}><option value="under_review">Under review</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select></label>
          <label className="form-wide">Resolution / manager note<textarea name="resolution" rows={2} required minLength={3} maxLength={2000}/></label>
          <SubmitButton className="secondary-button" type="submit">Save review</SubmitButton>
        </ActionStateForm>}
      </article>) : <EmptyState title="Nothing here yet" description="No disputes have been raised." actionHref="#create-form" actionLabel="Open a dispute" />}
      {hasMoreDisputes&&disputes.length>0&&<LoadMoreLink href={"/app/disputes?before="+encodeURIComponent(disputes[disputes.length-1].created_at)} label="Load older disputes"/>}
    </section>
  </div>;
}
