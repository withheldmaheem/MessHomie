import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { appointManager, offboardMember, updateMessName } from "./actions";

function currentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).format(new Date());
  return parts + "-01";
}
export default async function OwnerPage({ searchParams }: { searchParams: Promise<{ appointed?: string; updated?: string; offboarded?: string; error?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  if (mess.role !== "owner") redirect("/app?error=owner-only");
  const supabase = await createClient();
  const [{ data: members, error: memberError }, { data: appointments, error: appointmentError }] = await Promise.all([
    supabase.from("mess_memberships").select("user_id,role,profiles(display_name)")
      .eq("mess_id", mess.id).eq("status", "active").neq("role", "owner").order("joined_at"),
    supabase.from("manager_appointments").select("id,month_start,appointee_user_id,appointed_role,appointment_mode")
      .eq("mess_id", mess.id).eq("month_start", currentMonth()),
  ]);
  if (memberError || appointmentError) throw new Error("Unable to load owner controls");
  const params = await searchParams;
  const month = currentMonth();
  const managerOptions = (members ?? []).filter((member) => ["member", "first_manager", "second_manager"].includes(member.role));
  const nameFor = (id: string) => {
    const member = managerOptions.find((item) => item.user_id === id);
    const profile = member && (Array.isArray(member.profiles) ? member.profiles[0] : member.profiles);
    return profile?.display_name || "Mess member";
  };
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · OWNER ONLY</span><h1>Owner control center</h1><p className="muted">Manage monthly governance and review who holds manager responsibilities.</p></div><span className="module-icon large" aria-hidden="true">◆</span></div>
    {params.appointed && <PageNotice kind="success">Monthly manager appointment saved and audited.</PageNotice>}
    {params.updated && <PageNotice kind="success">Mess name updated.</PageNotice>}
    {params.offboarded && <PageNotice kind="success">Member access archived. Financial and historical records were preserved.</PageNotice>}
    {params.error === "offboard-self" && <PageNotice kind="error">The Owner cannot offboard their own account.</PageNotice>}
    {params.error?.startsWith("offboard") && params.error !== "offboard-self" && <PageNotice kind="error">Member access could not be archived. Check the reason and active membership.</PageNotice>}
    <section className="content-panel"><div className="panel-heading"><div><h2>Mess profile</h2><p>Update the shared workspace name. Its unique URL and accounting history remain unchanged.</p></div></div><ActionStateForm action={updateMessName} className="data-form compact-form"><label>Mess name<input name="name" required minLength={2} maxLength={80} defaultValue={mess.name}/></label><SubmitButton className="primary-button" type="submit">Save mess name</SubmitButton></ActionStateForm></section>
    {params.error && !params.error.startsWith("offboard") && <PageNotice kind="error">Could not save this Owner action. Check the member and current role.</PageNotice>}
    <section className="content-panel"><div className="panel-heading"><div><h2>{month} manager appointments</h2><p>The Owner has final appointment authority. Member voting may be recorded as advisory input.</p></div><span className="status-chip">OWNER AUTHORITY</span></div>
      {(["first_manager", "second_manager"] as const).map((role) => {
        const current = appointments?.find((item) => item.appointed_role === role);
        return <div className="appointment-card" key={role}>
          <div><b>{role === "first_manager" ? "First Manager" : "Second Manager"}</b><p>{current ? `Current appointee: ${nameFor(current.appointee_user_id)} · ${current.appointment_mode.replaceAll("_", " ")}` : "No appointment recorded for this month."}</p></div>
          <ActionStateForm action={appointManager} className="appointment-form">
            <input type="hidden" name="role" value={role}/><input type="hidden" name="month_start" value={month}/>
            <label>Appoint member<select name="user_id" required defaultValue={current?.appointee_user_id ?? ""}><option value="" disabled>Select an active member</option>{managerOptions.map((member) => {const profile=Array.isArray(member.profiles)?member.profiles[0]:member.profiles;return <option key={member.user_id} value={member.user_id}>{profile?.display_name||"Member"} · {member.role.replaceAll("_"," ")}</option>;})}</select></label>
            <label>Appointment basis<select name="mode" defaultValue="direct"><option value="direct">Direct Owner appointment</option><option value="after_vote">After member vote (advisory)</option></select></label>
            <SubmitButton className="primary-button" type="submit">Save appointment</SubmitButton>
          </ActionStateForm>
        </div>;
      })}
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Member access</h2><p>Archive access for a member who is leaving. Their financial and historical records remain preserved.</p></div><span className="status-chip">OWNER ONLY</span></div>
      {managerOptions.length ? managerOptions.map((member) => {
        const profile = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles;
        return <ActionStateForm action={offboardMember} className="appointment-card" key={member.user_id}>
          <input type="hidden" name="user_id" value={member.user_id}/>
          <div><b>{profile?.display_name || "Mess member"}</b><p>{member.role.replaceAll("_", " ")}</p></div>
          <label>Reason for archiving<input name="reason" required minLength={5} maxLength={300} placeholder="Member moved out of the mess"/></label>
          <ConfirmSubmit label="Archive member access" confirmLabel="Confirm archive" prompt="Archive this member’s access? Historical records will remain." className="mini-reject"/>
        </ActionStateForm>;
      }) : <EmptyState title="Nothing here yet" description="No active members available to archive." />}
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Governance rules</h2><p>Appointments are recorded in the audit trail.</p></div></div>
      <ul className="owner-rules"><li>Only the Owner can appoint or replace monthly managers.</li><li>Managers must be active, non-owner members of this mess.</li><li>A member cannot hold both manager positions at the same time.</li><li>Manager appointments are stored with the month, role, mode and actor.</li><li>Financial approvals still enforce maker-checker independently.</li></ul>
    </section>
  </div>;
}
