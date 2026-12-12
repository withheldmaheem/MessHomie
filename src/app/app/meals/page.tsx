import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { saveMeal } from "./actions";
import { redirect } from "next/navigation";

function dhakaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone:"Asia/Dhaka", year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts(new Date());
  const value = (key: string) => parts.find((part)=>part.type===key)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}
export default async function MealsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const today = dhakaToday();
  const { data: entries, error } = await supabase.from("meal_entries")
    .select("id,user_id,slot,units_milli,note,profiles(display_name)")
    .eq("mess_id",mess.id).eq("meal_date",today).order("slot");
  if (error) throw new Error("Unable to load meal entries");
  const params = await searchParams;
  const slots = ["breakfast","lunch","dinner"] as const;
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · ASIA/DHAKA</span><h1>Meals</h1><p className="muted">Record meal participation in integer milli-units.</p></div><span className="module-icon large">◷</span></div>
    {params.saved && <p className="notice-success" role="status">Meal entry saved.</p>}
    {params.error && <p className="notice-error" role="alert">Could not save the meal entry. Check the values and try again.</p>}
    <section className="content-panel"><div className="panel-heading"><div><h2>Record your meal</h2><p>1,000 units = one standard meal.</p></div></div><form action={saveMeal} className="data-form">
      <label>Date<input type="date" name="meal_date" defaultValue={today} required/></label>
      <label>Meal<select name="slot" defaultValue="lunch">{slots.map((slot)=><option key={slot} value={slot}>{slot[0].toUpperCase()+slot.slice(1)}</option>)}</select></label>
      <label>Meal units<select name="units" defaultValue="1000"><option value="0">OFF · 0</option><option value="500">Half · 500</option><option value="1000">Regular · 1,000</option><option value="1500">1.5 · 1,500</option><option value="2000">Double · 2,000</option></select></label>
      <label className="form-wide">Note (optional)<input name="note" maxLength={200} placeholder="Add a short note"/></label>
      <button className="primary-button" type="submit">Save meal <span>→</span></button>
    </form></section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Today’s meal register</h2><p>{today} · {entries?.length ?? 0} entries</p></div></div>
      {entries?.length ? <div className="data-table"><div className="table-head"><span>Member</span><span>Meal</span><span>Units</span></div>{entries.map((entry)=>{const profile=Array.isArray(entry.profiles)?entry.profiles[0]:entry.profiles;return <div className="table-row" key={entry.id}><b>{profile?.display_name || "Member"}</b><span>{entry.slot}</span><strong>{entry.units_milli.toLocaleString("en-BD")}</strong></div>;})}</div> : <p className="empty-copy">No meal entries recorded for today yet.</p>}
    </section>
  </div>;
}
