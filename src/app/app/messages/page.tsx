import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createConversation, sendMessage, markConversationRead } from "./actions";

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ created?: string; sent?: string; read?: string; error?: string }> }) {
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const [{ data: conversations, error }, { data: members, error: memberError }, { data: { user } }] = await Promise.all([
    supabase.from("conversations").select("id,kind,title,created_at").eq("mess_id", mess.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("mess_memberships").select("user_id,profiles(display_name)").eq("mess_id", mess.id).eq("status", "active").neq("user_id", (await supabase.auth.getUser()).data.user?.id ?? ""),
    supabase.auth.getUser(),
  ]);
  if (error || memberError) throw new Error("Unable to load conversations");
  const ids = (conversations ?? []).map((item) => item.id);
  const [{ data: messages }, { data: participants }] = ids.length ? await Promise.all([
    supabase.from("messages").select("id,conversation_id,sender_id,body,created_at,profiles(display_name)")
      .eq("mess_id", mess.id).in("conversation_id", ids).order("created_at", { ascending: false }).limit(250),
    supabase.from("conversation_members").select("conversation_id,user_id,profiles(display_name)")
      .eq("mess_id", mess.id).in("conversation_id", ids),
  ]) : [{ data: [] }, { data: [] }];
  const params = await searchParams;
  return <div className="page-stack">
    <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · COMMUNICATION</span><h1>Messages</h1><p className="muted">Private and group conversations within your mess.</p></div><span className="module-icon large">▱</span></div>
    {params.created && <p className="notice-success" role="status">Conversation created.</p>}
    {params.sent && <p className="notice-success" role="status">Message sent.</p>}
    {params.read && <p className="notice-success" role="status">Conversation marked as read.</p>}
    {params.error && <p className="notice-error" role="alert">Could not complete the messaging action. Check participants and access.</p>}
    <section className="content-panel"><div className="panel-heading"><div><h2>Start a conversation</h2><p>Private chat requires one other active member. Group chat supports multiple members.</p></div></div>
      <form action={createConversation} className="data-form">
        <label>Conversation type<select name="kind"><option value="group">Mess group</option><option value="private">Private · one-to-one</option></select></label>
        <label>Group title (optional)<input name="title" maxLength={100} placeholder="Kitchen planning"/></label>
        <label className="form-wide">Add active members<select name="member_ids" multiple required size={Math.min(6, Math.max(3, members?.length ?? 3))}>{(members ?? []).map((member) => {const profile=Array.isArray(member.profiles)?member.profiles[0]:member.profiles;return <option key={member.user_id} value={member.user_id}>{profile?.display_name || "Member"}</option>;})}</select></label>
        <button className="primary-button" type="submit">Create conversation</button>
      </form>
    </section>
    <section className="page-stack"><div className="section-heading"><div><span className="eyebrow">YOUR INBOX</span><h2>Conversations</h2></div><span className="muted">{conversations?.length ?? 0} threads</span></div>
      {conversations?.length ? conversations.map((conversation) => {
        const thread = (messages ?? []).filter((message) => message.conversation_id === conversation.id).reverse();
        const people = (participants ?? []).filter((person) => person.conversation_id === conversation.id).map((person) => {const profile=Array.isArray(person.profiles)?person.profiles[0]:person.profiles;return profile?.display_name || "Member";});
        return <article className="content-panel conversation-card" key={conversation.id}>
          <div className="panel-heading"><div><h2>{conversation.title || (conversation.kind === "private" ? people.filter((_, index) => index === 0).join("") || "Private chat" : "Mess group")}</h2><p>{conversation.kind} · {people.join(", ")}</p></div>
            <form action={markConversationRead}><input type="hidden" name="conversation_id" value={conversation.id}/><button className="text-action" type="submit">Mark read</button></form>
          </div>
          <div className="message-history">{thread.map((message) => {const profile=Array.isArray(message.profiles)?message.profiles[0]:message.profiles;return <div className={message.sender_id===user?.id?"message-bubble mine":"message-bubble"} key={message.id}><b>{message.sender_id===user?.id?"You":profile?.display_name||"Member"}</b><p>{message.body}</p><small>{new Date(message.created_at).toLocaleString("en-BD",{timeZone:"Asia/Dhaka",dateStyle:"short",timeStyle:"short"})}</small></div>;})}{thread.length===0&&<p className="empty-copy">No messages yet. Start the conversation.</p>}</div>
          <form action={sendMessage} className="send-message-form"><input type="hidden" name="conversation_id" value={conversation.id}/><label className="sr-only" htmlFor={`message-${conversation.id}`}>Message</label><input id={`message-${conversation.id}`} name="body" required maxLength={10000} placeholder="Write a message…"/><button className="primary-button" type="submit">Send</button></form>
        </article>;
      }) : <section className="content-panel"><p className="empty-copy">No conversations yet. Start a group or private chat.</p></section>}
    </section>
  </div>;
}
