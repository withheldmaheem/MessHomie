import { LoadMoreLink } from "@/components/load-more-link";
import { PageNotice } from "@/components/page-notice";
import { EmptyState } from "@/components/empty-state";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createEvent, respondToEvent } from "./actions";

function formatDhaka(value: string) {
  return new Date(value).toLocaleString("en-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; responded?: string; error?: string; after?: string }>;
}) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const params = await searchParams;
  let eventQuery = supabase.from("events").select("id,title,description,starts_at,ends_at,location,created_by")
    .eq("mess_id", mess.id).order("starts_at", { ascending: true });
  if (params.after) eventQuery = eventQuery.gt("starts_at", params.after);
  const [{ data: eventRows, error }, { data: rsvps }, { data: { user } }] = await Promise.all([
    eventQuery.limit(101),
    supabase.from("event_rsvps").select("event_id,user_id,response").eq("mess_id", mess.id),
    supabase.auth.getUser(),
  ]);
  if (error) throw new Error("Unable to load mess events");
  const events = (eventRows ?? []).slice(0, 100);
  const hasMoreEvents = (eventRows ?? []).length > 100;
  const now = Date.now();
  const upcoming = (events ?? []).filter((event) => new Date(event.starts_at).getTime() >= now);
  const past = (events ?? []).filter((event) => new Date(event.starts_at).getTime() < now).reverse();
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · COMMUNITY</span><h1>Events & gatherings</h1><p className="muted">Plan shared meals, birthdays, picnics and mess gatherings.</p></div><span className="module-icon large" aria-hidden="true">▦</span></div>
    {params.saved && <PageNotice kind="success">Event created successfully.</PageNotice>}
    {params.responded && <PageNotice kind="success">Your RSVP has been updated.</PageNotice>}
    {params.error && <PageNotice kind="error">Could not complete that event action. Check the date range and try again.</PageNotice>}
    <section className="content-panel">
      <div className="panel-heading"><div><h2>Create an event</h2><p>Times are interpreted in Asia/Dhaka.</p></div></div>
      <ActionStateForm id="create-form" action={createEvent} className="data-form">
        <label>Event name<input name="title" required minLength={3} maxLength={120} placeholder="Friday dinner"/></label>
        <label>Starts at · Dhaka<input name="starts_at" type="datetime-local" required/></label>
        <label>Ends at · Dhaka<input name="ends_at" type="datetime-local"/></label>
        <label>Location<input name="location" maxLength={180} placeholder="Mess rooftop"/></label>
        <label className="form-wide">Description<textarea name="description" rows={3} maxLength={3000} placeholder="What should members know?"/></label>
        <SubmitButton className="primary-button" type="submit">Create event</SubmitButton>
      </ActionStateForm>
    </section>
    <section className="page-stack">
      <div className="section-heading"><div><span className="eyebrow">UP NEXT</span><h2>Upcoming events</h2></div><span className="muted">{upcoming.length} scheduled</span></div>
      {upcoming.length ? upcoming.map((event) => {
        const attendees = (rsvps ?? []).filter((item) => item.event_id === event.id);
        const mine = attendees.find((item) => item.user_id === user?.id);
        return <article className="content-panel" key={event.id}>
          <div className="panel-heading"><div><h2>{event.title}</h2><p>{formatDhaka(event.starts_at)}{event.location ? ` · ${event.location}` : ""}</p></div><span className="status-chip">{attendees.filter((item) => item.response === "going").length} going</span></div>
          {event.description && <p className="muted">{event.description}</p>}
          <ActionStateForm action={respondToEvent} className="event-rsvp">
            <input type="hidden" name="event_id" value={event.id}/>
            <label>Your response<select name="response" defaultValue={mine?.response ?? "going"}><option value="going">Going</option><option value="maybe">Maybe</option><option value="not_going">Not going</option></select></label>
            <SubmitButton className="primary-button" type="submit">Save RSVP</SubmitButton>
          </ActionStateForm>
          <p className="muted">{attendees.length} member responses · {attendees.filter((item) => item.response === "maybe").length} maybe · {attendees.filter((item) => item.response === "not_going").length} not going</p>
        </article>;
      }) : <section className="content-panel"><EmptyState title="Nothing here yet" description="No upcoming events. Create the first gathering for your mess." actionHref="#create-form" actionLabel="Create an event" /></section>}
    </section>
    {hasMoreEvents&&events.length>0&&<LoadMoreLink href={"/app/events?after="+encodeURIComponent(events[events.length-1].starts_at)} label="Load more events"/>}
    {past.length > 0 && <section className="content-panel"><div className="panel-heading"><div><h2>Past events</h2><p>Previous gatherings are kept as history.</p></div></div>{past.slice(0,20).map((event) => <div className="table-row" key={event.id}><b>{event.title}</b><span>{formatDhaka(event.starts_at)}</span><span>{event.location ?? "—"}</span></div>)}</section>}
  </div>;
}
