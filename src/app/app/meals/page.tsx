import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { ActionStateForm } from "@/components/action-state-form";
import { createClient } from "@/lib/supabase/server";
import { SubmitButton } from "@/components/submit-button";
import { getCurrentMess } from "@/lib/mess-context";
import { saveMeal,submitGuestMeal,requestMealCorrection,reviewMealCorrection,createMealPattern,saveMealPatternRule,assignMealPattern,applyMealPattern,updateMealSettings } from "./actions";
import { redirect } from "next/navigation";

function dhakaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone:"Asia/Dhaka", year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts(new Date());
  const value = (key: string) => parts.find((part)=>part.type===key)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}
export default async function MealsPage({ searchParams }: { searchParams: Promise<{ saved?: string; guestSaved?:string; correctionSaved?:string; reviewed?:string; patternSaved?:string; patternApplied?:string; error?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const today = dhakaToday();
  const [{data:entries,error},{data:guests},{data:corrections},{data:{user}},{data:patterns},{data:patternRules},{data:members}] = await Promise.all([
    supabase.from("meal_entries").select("id,user_id,slot,units_milli,note,profiles(display_name)").eq("mess_id",mess.id).eq("meal_date",today).order("slot"),
    supabase.from("guest_meals").select("id,guest_name,guest_count,slot,units_per_guest_milli,note").eq("mess_id",mess.id).eq("meal_date",today).order("created_at"),
    supabase.from("meal_correction_requests").select("id,meal_entry_id,requested_by,requested_units_milli,reason,status,created_at").eq("mess_id",mess.id).eq("status","pending").order("created_at"),
    supabase.auth.getUser(),
    supabase.from("meal_patterns").select("id,name,breakfast,lunch,dinner,is_default").eq("mess_id",mess.id).order("created_at"),
    supabase.from("meal_pattern_rules").select("id,pattern_id,weekday,slot,units_milli").eq("mess_id",mess.id).order("weekday"),
    supabase.from("mess_memberships").select("user_id,profiles(display_name)").eq("mess_id",mess.id).eq("status","active")
  ]);
  if (error) throw new Error("Unable to load meal entries");
  const {data:settings}=await supabase.from("mess_settings").select("default_breakfast,default_lunch,default_dinner,meal_cutoff_minutes,breakfast_at,lunch_at,dinner_at").eq("mess_id",mess.id).maybeSingle();
  const params = await searchParams;
  const slots = ["breakfast","lunch","dinner"] as const;
  const isManager=["owner","first_manager","second_manager"].includes(mess.role);
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · ASIA/DHAKA</span><h1>Meals</h1><p className="muted">Pattern-ready meal planning with database-enforced cutoffs and correction approval.</p></div><span className="module-icon large" aria-hidden="true">◷</span></div>
    {params.saved && <PageNotice kind="success">Meal entry saved.</PageNotice>}
    {params.guestSaved && <PageNotice kind="success">Guest meal recorded.</PageNotice>}
    {params.correctionSaved && <PageNotice kind="success">Correction request submitted for review.</PageNotice>}
    {params.reviewed && <PageNotice kind="success">Correction request reviewed.</PageNotice>}{params.patternSaved&&<PageNotice kind="success">Meal pattern saved.</PageNotice>}{params.patternApplied&&<PageNotice kind="success">Meal pattern applied without overwriting manual entries.</PageNotice>}
    {params.error && <PageNotice kind="error">Could not complete the meal action. The cutoff may have passed or the request may be invalid.</PageNotice>}

    <section className="content-panel"><div className="panel-heading"><div><h2>Meal patterns</h2><p>Apply the selected pattern to your date. Existing manual entries are preserved.</p></div></div>
      <ActionStateForm action={applyMealPattern} className="data-form compact-form"><label>Apply pattern for date<input type="date" name="meal_date" defaultValue={today} required/></label><SubmitButton className="primary-button" type="submit">Apply my meal pattern</SubmitButton></ActionStateForm>

      {isManager&&<><h3>Mess-wide defaults and cutoff</h3><ActionStateForm action={updateMealSettings} className="data-form compact-form">
       <label><input type="checkbox" name="default_breakfast" defaultChecked={settings?.default_breakfast??false}/> Default breakfast ON</label>
       <label><input type="checkbox" name="default_lunch" defaultChecked={settings?.default_lunch??true}/> Default lunch ON</label>
       <label><input type="checkbox" name="default_dinner" defaultChecked={settings?.default_dinner??true}/> Default dinner ON</label>
       <label>Breakfast starts<input type="time" name="breakfast_at" defaultValue={(settings?.breakfast_at??"08:00").slice(0,5)} required/></label>
       <label>Lunch starts<input type="time" name="lunch_at" defaultValue={(settings?.lunch_at??"13:00").slice(0,5)} required/></label>
       <label>Dinner starts<input type="time" name="dinner_at" defaultValue={(settings?.dinner_at??"20:00").slice(0,5)} required/></label>
       <label>Cutoff minutes before meal<input type="number" name="cutoff" min="0" max="1440" defaultValue={settings?.meal_cutoff_minutes??0} required/></label>
       <SubmitButton className="secondary-button" type="submit">Save meal settings</SubmitButton>
      </ActionStateForm></>}
      {(patterns??[]).length>0&&<div className="data-table"><div className="table-head"><span>Pattern</span><span>Default</span><span>Meals</span></div>{patterns!.map(p=><div className="table-row" key={p.id}><b>{p.name}</b><span>{p.is_default?"Yes":"No"}</span><span>{[p.breakfast&&"Breakfast",p.lunch&&"Lunch",p.dinner&&"Dinner"].filter(Boolean).join(", ")||"None"}</span></div>)}</div>}
      {isManager&&<><h3>Create a pattern</h3><ActionStateForm action={createMealPattern} className="data-form compact-form"><label>Name<input name="name" required minLength={2} maxLength={80}/></label><label><input type="checkbox" name="breakfast"/> Breakfast</label><label><input type="checkbox" name="lunch" defaultChecked/> Lunch</label><label><input type="checkbox" name="dinner" defaultChecked/> Dinner</label><label><input type="checkbox" name="is_default"/> Set as mess default</label><SubmitButton className="secondary-button" type="submit">Create pattern</SubmitButton></ActionStateForm>
      {(patterns??[]).length>0&&<><h3>Configure weekly rule</h3><ActionStateForm action={saveMealPatternRule} className="data-form compact-form"><label>Pattern<select name="pattern_id" required>{patterns!.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Weekday<select name="weekday">{["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].map((day,i)=><option key={day} value={i}>{day}</option>)}</select></label><label>Meal<select name="slot">{slots.map(slot=><option key={slot} value={slot}>{slot}</option>)}</select></label><label>Units<select name="units"><option value="0">OFF · 0</option><option value="500">Half · 500</option><option value="1000">Regular · 1,000</option><option value="1500">1.5 · 1,500</option><option value="2000">Double · 2,000</option></select></label><SubmitButton className="secondary-button" type="submit">Save weekly rule</SubmitButton></ActionStateForm>
      <h3>Assign pattern to member</h3><ActionStateForm action={assignMealPattern} className="data-form compact-form"><label>Member<select name="user_id" required>{(members??[]).map(m=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return <option key={m.user_id} value={m.user_id}>{p?.display_name||"Member"}</option>;})}</select></label><label>Pattern<select name="pattern_id" required>{patterns!.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Start date<input name="start_date" type="date" defaultValue={today} required/></label><label>End date (optional)<input name="end_date" type="date"/></label><SubmitButton className="secondary-button" type="submit">Assign pattern</SubmitButton></ActionStateForm></>}
      {(patternRules??[]).length>0&&<p className="muted">{patternRules!.length} weekly rules configured.</p>}</>}
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Record your meal</h2><p>1,000 units = one standard meal. Cutoff is enforced by PostgreSQL.</p></div></div><ActionStateForm action={saveMeal} className="data-form">
      <label>Date<input type="date" name="meal_date" defaultValue={today} required/></label>
      <label>Meal<select name="slot" defaultValue="lunch">{slots.map((slot)=><option key={slot} value={slot}>{slot[0].toUpperCase()+slot.slice(1)}</option>)}</select></label>
      <label>Meal units<select name="units" defaultValue="1000"><option value="0">OFF · 0</option><option value="500">Half · 500</option><option value="1000">Regular · 1,000</option><option value="1500">1.5 · 1,500</option><option value="2000">Double · 2,000</option></select></label>
      <label className="form-wide">Note (optional)<input name="note" maxLength={200} placeholder="Add a short note"/></label>
      <SubmitButton className="primary-button" type="submit">Save meal <span>→</span></SubmitButton>
    </ActionStateForm></section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Register a guest meal</h2><p>Guest portions are tracked separately from member meals.</p></div></div>
      <ActionStateForm action={submitGuestMeal} className="data-form">
        <label>Guest name<input name="guest_name" required maxLength={100}/></label>
        <label>Guest count<input name="guest_count" type="number" min="1" max="20" defaultValue="1" required/></label>
        <label>Date<input type="date" name="meal_date" defaultValue={today} required/></label>
        <label>Meal<select name="slot" defaultValue="lunch">{slots.map(slot=><option key={slot} value={slot}>{slot}</option>)}</select></label>
        <label>Units per guest<select name="units" defaultValue="1000"><option value="500">Half · 500</option><option value="1000">Regular · 1,000</option><option value="1500">1.5 · 1,500</option><option value="2000">Double · 2,000</option></select></label>
        <label>Note<input name="note" maxLength={200}/></label>
        <SubmitButton className="primary-button" type="submit">Record guest meal</SubmitButton>
      </ActionStateForm>
      {(guests??[]).length>0&&<div className="data-table"><div className="table-head"><span>Guest</span><span>Meal</span><span>Portions</span></div>{guests!.map(g=><div className="table-row" key={g.id}><b>{g.guest_name} × {g.guest_count}</b><span>{g.slot}</span><strong>{(g.guest_count*g.units_per_guest_milli).toLocaleString("en-BD")}</strong></div>)}</div>}
    </section>
    <section className="content-panel"><div className="panel-heading"><div><h2>Today’s meal register</h2><p>{today} · {entries?.length ?? 0} member entries</p></div></div>
      {entries?.length ? <div className="data-table"><div className="table-head"><span>Member</span><span>Meal</span><span>Units</span></div>{entries.map((entry)=>{const profile=Array.isArray(entry.profiles)?entry.profiles[0]:entry.profiles;return <div className="table-row" key={entry.id}><b>{profile?.display_name || "Member"}</b><span>{entry.slot}</span><strong>{entry.units_milli.toLocaleString("en-BD")}</strong>{(entry.user_id===user?.id||isManager)&&<details className="form-wide"><summary>Request correction</summary><ActionStateForm action={requestMealCorrection} className="data-form compact-form"><input type="hidden" name="meal_entry_id" value={entry.id}/><label>Correct units<input name="units" type="number" min="0" max="5000" step="1" defaultValue={entry.units_milli} required/></label><label>Reason<input name="reason" minLength={5} maxLength={500} required/></label><SubmitButton className="secondary-button" type="submit">Submit correction</SubmitButton></ActionStateForm></details>}</div>;})}</div> : <EmptyState title="Nothing here yet" description="No meal entries recorded for today yet." />}
    </section>
    {isManager&&<section className="content-panel"><div className="panel-heading"><div><h2>Pending meal corrections</h2><p>Managers cannot approve their own correction requests.</p></div></div>
      {(corrections??[]).length?corrections!.map(c=><article className="notification-item" key={c.id}><div className="notification-content"><b>Requested units: {c.requested_units_milli}</b><p>{c.reason}</p><small>{new Date(c.created_at).toLocaleString("en-BD",{timeZone:"Asia/Dhaka"})}</small><ActionStateForm action={reviewMealCorrection} className="data-form compact-form"><input type="hidden" name="request_id" value={c.id}/><label>Review note<input name="note" maxLength={500}/></label><SubmitButton className="primary-button" name="decision" value="approve">Approve</SubmitButton><SubmitButton className="secondary-button" name="decision" value="reject">Reject</SubmitButton></ActionStateForm></div></article>):<EmptyState title="Nothing here yet" description="No pending corrections." />}
    </section>}
  </div>;
}
