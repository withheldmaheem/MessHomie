import { EmptyState } from "@/components/empty-state";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { resolveEffectiveMessRole } from "@/lib/roles";

const roleLabels: Record<string, string> = {
  owner: "Owner", first_manager: "First Manager", second_manager: "Second Manager",
  member: "Member", archived_member: "Archived Member",
};

function currentDhakaMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}-01`;
}

export default async function MembersPage() {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const [{ data: members, error }, { data: appointments, error: appointmentError }] = await Promise.all([
    supabase.from("mess_memberships")
      .select("user_id,role,status,joined_at,profiles(display_name,avatar_url)")
      .eq("mess_id", mess.id)
      .order("joined_at", { ascending: true }),
    supabase.from("manager_appointments")
      .select("appointee_user_id,appointed_role")
      .eq("mess_id", mess.id)
      .eq("month_start", currentDhakaMonth()),
  ]);
  if (error || appointmentError) throw new Error("Unable to load member directory");
  const currentManagerRoles = new Map((appointments ?? []).map((appointment) => [appointment.appointee_user_id, appointment.appointed_role]));
  const active = (members ?? []).filter((member) => member.status === "active");
  const archived = (members ?? []).filter((member) => member.status !== "active");
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · PEOPLE</span><h1>Member directory</h1><p className="muted">People and roles in this mess workspace.</p></div><span className="module-icon large" aria-hidden="true">♧</span></div>
    <section className="content-panel"><div className="panel-heading"><div><h2>Active members</h2><p>{active.length} active people</p></div><span className="status-chip">ACTIVE</span></div>
      {active.length ? active.map((member) => {
        const profile = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles;
        const label = profile?.display_name || "Mess member";
        return <article className="member-row" key={member.user_id}>
          <span className="avatar" aria-hidden="true">{label.slice(0,1).toUpperCase()}</span>
          <div className="member-details"><b>{label}</b><small>Member since {new Date(member.joined_at).toLocaleDateString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })}</small></div>
          <span className="status-chip">{roleLabels[resolveEffectiveMessRole(member.role, currentManagerRoles.get(member.user_id))]}</span>
        </article>;
      }) : <EmptyState title="Nothing here yet" description="No active members found." />}
    </section>
    {archived.length > 0 && <section className="content-panel"><div className="panel-heading"><div><h2>Archived members</h2><p>Historical membership remains preserved.</p></div><span className="muted">{archived.length}</span></div>
      {archived.map((member) => <div className="member-row" key={member.user_id}><span className="avatar">A</span><div className="member-details"><b>Archived member</b><small>Historical access only</small></div><span className="status-chip">ARCHIVED</span></div>)}
    </section>}
  </div>;
}
