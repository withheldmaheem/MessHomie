import { LoadMoreLink } from "@/components/load-more-link";
import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { submitLeaveRequest, reviewLeaveRequest } from "./actions";

function dhakaDate(value: string) {
  return new Date(`${value}T12:00:00+06:00`).toLocaleDateString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" });
}

export default async function LeavePage({ searchParams }: { searchParams: Promise<{ saved?: string; reviewed?: string; error?: string; before?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const params = await searchParams;
  let leaveQuery = supabase.from("leave_requests").select("id,user_id,starts_on,ends_on,reason,status,created_at,profiles(display_name)")
    .eq("mess_id", mess.id).order("starts_on", { ascending: false });
  if (params.before) leaveQuery = leaveQuery.lt("starts_on", params.before);
  const [{ data: requestRows, error }, { data: { user } }] = await Promise.all([
    leaveQuery.limit(101),
    supabase.auth.getUser(),
  ]);
  if (error) throw new Error("Unable to load leave requests");
  const requests = (requestRows ?? []).slice(0, 100);
  const hasMoreRequests = (requestRows ?? []).length > 100;
  const canReview = ["owner", "first_manager", "second_manager"].includes(mess.role);
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · MEAL PLANNING</span><h1>Leave calendar</h1><p className="muted">Tell the mess when you will be away so meal planning stays accurate.</p></div><span className="module-icon large" aria-hidden="true">◫</span></div>
    {params.saved && <PageNotice kind="success">Leave request submitted.</PageNotice>}
    {params.reviewed && <PageNotice kind="success">Leave request reviewed.</PageNotice>}
    {params.error && <PageNotice kind="error">Could not complete this leave action. Check permissions and dates.</PageNotice>}
    <section className="content-panel"><div className="panel-heading"><div><h2>Request leave</h2><p>Requests are pending until a manager reviews them. Approved leave does not silently rewrite existing meal entries.</p></div></div>
      <ActionStateForm id="create-form" action={submitLeaveRequest} className="data-form">
        <label>First day away<input type="date" name="starts_on" required/></label>
        <label>Last day away<input type="date" name="ends_on" required/></label>
        <label className="form-wide">Reason (optional)<input name="reason" maxLength={500} placeholder="Travelling home"/></label>
        <SubmitButton className="primary-button" type="submit">Submit leave request</SubmitButton>
      </ActionStateForm>
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Mess leave calendar</h2><p>Requests are visible to active members of this mess.</p></div><span className="muted">{requests?.length ?? 0} requests</span></div>
      {requests?.length ? requests.map((request) => {
        const profile = Array.isArray(request.profiles) ? request.profiles[0] : request.profiles;
        const own = request.user_id === user?.id;
        return <article className="leave-item" key={request.id}>
          <div><b>{profile?.display_name ?? (own ? "You" : "Mess member")}{own ? " · You" : ""}</b><p>{dhakaDate(request.starts_on)} – {dhakaDate(request.ends_on)}</p>{request.reason && <small>{request.reason}</small>}</div>
          <div className="leave-status"><span className="status-chip">{request.status}</span>
            {canReview && request.status === "pending" && !own && <ActionStateForm action={reviewLeaveRequest}><input type="hidden" name="id" value={request.id}/><SubmitButton name="decision" value="approved" className="mini-approve">Approve</SubmitButton><SubmitButton name="decision" value="rejected" className="mini-reject">Reject</SubmitButton></ActionStateForm>}
          </div>
        </article>;
      }) : <EmptyState title="Nothing here yet" description="No leave requests yet." actionHref="#create-form" actionLabel="Request leave" />}
      {hasMoreRequests&&requests.length>0&&<LoadMoreLink href={"/app/leave?before="+encodeURIComponent(requests[requests.length-1].starts_on)} label="Load older leave requests"/>}
    </section>
  </div>;
}
