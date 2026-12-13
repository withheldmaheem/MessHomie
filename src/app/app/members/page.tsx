import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";

const roleLabels: Record<string, string> = {
  owner: "Owner", first_manager: "First Manager", second_manager: "Second Manager",
  member: "Member", archived_member: "Archived Member",
};

export default async function MembersPage() {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: members, error } = await supabase.from("mess_memberships")
    .select("user_id,role,status,joined_at,profiles(display_name,avatar_url)")
    .eq("mess_id", mess.id)
    .order("joined_at", { ascending: true });
  if (error) throw new Error("Unable to load member directory");
  const active = (members ?? []).filter((member) => member.status === "active");
  const archived = (members ?? []).filter((member) => member.status !== "active");
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · PEOPLE</span><h1>Member directory</h1><p className="muted">People and roles in this mess workspace.</p></div><span className="module-icon large">♧</span></div>
    <section className="content-panel"><div className="panel-heading"><div><h2>Active members</h2><p>{active.length} active people</p></div><span className="status-chip">ACTIVE</span></div>
      {active.length ? active.map((member) => {
        const profile = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles;
        const label = profile?.display_name || "Mess member";
        return <article className="member-row" key={member.user_id}>
          <span className="avatar" aria-hidden="true">{label.slice(0,1).toUpperCase()}</span>
          <div className="member-details"><b>{label}</b><small>Member since {new Date(member.joined_at).toLocaleDateString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })}</small></div>
          <span className="status-chip">{roleLabels[member.role] ?? member.role}</span>
        </article>;
      }) : <p className="empty-copy">No active members found.</p>}
    </section>
    {archived.length > 0 && <section className="content-panel"><div className="panel-heading"><div><h2>Archived members</h2><p>Historical membership remains preserved.</p></div><span className="muted">{archived.length}</span></div>
      {archived.map((member) => <div className="member-row" key={member.user_id}><span className="avatar">A</span><div className="member-details"><b>Archived member</b><small>Historical access only</small></div><span className="status-chip">ARCHIVED</span></div>)}
    </section>}
  </div>;
}
