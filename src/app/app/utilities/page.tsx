import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { formatPaisa } from "@/lib/finance";
import { SubmitButton } from "@/components/submit-button";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createUtility } from "./actions";
import { RevealWifiPassword } from "./reveal-wifi-password";

function taka(value: string | number | bigint | null) {
  if (value === null) return "Not set";
  return formatPaisa(BigInt(value));
}
export default async function UtilitiesPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: utilities, error } = await supabase.from("utilities")
    .select("id,utility_type,label,provider,account_reference,monthly_cost_paisa,renewal_date,created_at")
    .eq("mess_id", mess.id).order("created_at", { ascending: false });
  if (error) throw new Error("Unable to load utility information");
  const params = await searchParams;
  const canManage = ["owner", "first_manager", "second_manager"].includes(mess.role);
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · SHARED SERVICES</span><h1>Wi-Fi & utilities</h1><p className="muted">Shared internet and household service information with protected credentials.</p></div><span className="module-icon large" aria-hidden="true">⌁</span></div>
    {params.saved && <PageNotice kind="success">Utility record saved.</PageNotice>}
    {params.error && <PageNotice kind="error">Could not save the utility record. {params.error === "vault" ? "The secure vault key is missing or invalid." : "Check permissions and input."}</PageNotice>}
    {canManage && <section className="content-panel"><div className="panel-heading"><div><h2>Add utility details</h2><p>Wi-Fi secrets are encrypted with AES-256-GCM before storage.</p></div></div>
      <ActionStateForm action={createUtility} className="data-form">
        <label>Type<select name="utility_type"><option value="wifi">Wi-Fi</option><option value="internet">Internet service</option><option value="electricity">Electricity</option><option value="gas">Gas</option><option value="water">Water</option><option value="other">Other</option></select></label>
        <label>Label / SSID<input name="label" required maxLength={100} placeholder="Home Wi-Fi"/></label>
        <label>Provider<input name="provider" maxLength={100} placeholder="ISP / provider"/></label>
        <label>Account reference<input name="account_reference" maxLength={120} placeholder="Customer ID (optional)"/></label>
        <label>Monthly cost (৳)<input name="monthly_cost" inputMode="decimal" placeholder="1200.00"/></label>
        <label>Renewal date<input name="renewal_date" type="date"/></label>
        <label className="form-wide">Wi-Fi password / secret<input name="secret" type="password" autoComplete="new-password" maxLength={500} placeholder="Stored encrypted; only revealed on request"/></label>
        <SubmitButton className="primary-button" type="submit">Save utility</SubmitButton>
      </ActionStateForm>
    </section>}
    <section className="content-panel"><div className="panel-heading"><div><h2>Shared services</h2><p>{utilities?.length ?? 0} records</p></div></div>
      {utilities?.length ? utilities.map((item) => <article className="utility-item" key={item.id}>
        <div className="ticket-heading"><div><b>{item.label}</b><p>{item.utility_type.toUpperCase()}{item.provider ? ` · ${item.provider}` : ""}</p></div><span className="status-chip">{taka(item.monthly_cost_paisa)} / month</span></div>
        {item.account_reference && <p className="muted">Account reference: {item.account_reference}</p>}
        {item.renewal_date && <p className="muted">Renewal: {new Date(`${item.renewal_date}T12:00:00+06:00`).toLocaleDateString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })}</p>}
        {item.utility_type === "wifi" && <RevealWifiPassword utilityId={item.id}/>}
      </article>) : <EmptyState title="Nothing here yet" description="No shared utility details have been added." />}
    </section>
  </div>;
}
