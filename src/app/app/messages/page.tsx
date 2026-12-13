import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createConversation,sendMessage,markConversationRead } from "./actions";
import { RealtimeThread } from "./realtime-thread";
export default async function MessagesPage({searchParams}:{searchParams:Promise<{created?:string;sent?:string;conversation?:string;read?:string;edited?:string;deleted?:string;reacted?:string;error?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();
 const [{data:conversations,error},{data:members, error:memberError},{data:{user}}]=await Promise.all([
  supabase.from("conversations").select("id,kind,title,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false}).limit(50),
  supabase.from("mess_memberships").select("user_id,profiles(display_name)").eq("mess_id",mess.id).eq("status","active"),
  supabase.auth.getUser()
 ]);
 if(error||memberError)throw new Error("Unable to load conversations");if(!user)redirect("/auth/sign-in");
 const ids=(conversations??[]).map(c=>c.id);
 const [{data:messages},{data:participants}]=ids.length?await Promise.all([
  supabase.from("messages").select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at,attachment_path,attachment_name,attachment_mime_type,profiles(display_name)").eq("mess_id",mess.id).in("conversation_id",ids).order("created_at",{ascending:false}).limit(300),
  supabase.from("conversation_members").select("conversation_id,user_id,last_read_at,profiles(display_name)").eq("mess_id",mess.id).in("conversation_id",ids)
 ]):[{data:[]},{data:[]}];
 const messageIds=(messages??[]).map(m=>m.id);
 const {data:reactions}=messageIds.length?await supabase.from("message_reactions").select("message_id,user_id,reaction").in("message_id",messageIds):{data:[]};
 const params=await searchParams;
 const prepared=await Promise.all((messages??[]).map(async m=>{
  const profile=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;
  const {data:signed}=m.attachment_path?await supabase.storage.from("messhub-chat").createSignedUrl(m.attachment_path,300):{data:null};
  const messageReactions=(reactions??[]).filter(r=>r.message_id===m.id);
  const reactionSummary=["like","heart","laugh","sad","wow"].map(reaction=>({reaction,count:messageReactions.filter(r=>r.reaction===reaction).length,mine:messageReactions.some(r=>r.reaction===reaction&&r.user_id===user.id)}));
  return {id:m.id,sender_id:m.sender_id,body:m.body,created_at:m.created_at,edited_at:m.edited_at,deleted_at:m.deleted_at,attachment_name:m.attachment_name,attachment_mime_type:m.attachment_mime_type,attachmentUrl:signed?.signedUrl??null,senderName:profile?.display_name||"Member",reactions:reactionSummary};
 }));
 const isManager=["owner","first_manager","second_manager"].includes(mess.role);
 return <div className="page-stack">
  <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · COMMUNICATION</span><h1>Messages</h1><p className="muted">Private and group conversations with live updates, attachments and read receipts.</p></div><span className="module-icon large">▱</span></div>
  {params.created&&<p className="notice-success" role="status">Conversation created.</p>}{params.sent&&<p className="notice-success" role="status">Message sent.</p>}{params.read&&<p className="notice-success" role="status">Conversation marked as read.</p>}{params.edited&&<p className="notice-success" role="status">Message edited.</p>}{params.deleted&&<p className="notice-success" role="status">Message deleted.</p>}{params.reacted&&<p className="notice-success" role="status">Reaction updated.</p>}{params.error&&<p className="notice-error" role="alert">Could not complete the messaging action. Check the file size, message window and conversation access.</p>}
  <section className="content-panel"><div className="panel-heading"><div><h2>Start a conversation</h2><p>Private chat requires one other active member. Group chat supports multiple members.</p></div></div>
   <form action={createConversation} className="data-form"><label>Conversation type<select name="kind"><option value="group">Mess group</option><option value="private">Private · one-to-one</option></select></label><label>Group title (optional)<input name="title" maxLength={100} placeholder="Kitchen planning"/></label><label className="form-wide">Add active members<select name="member_ids" multiple required size={Math.min(6,Math.max(3,members?.length??3))}>{(members??[]).filter(m=>m.user_id!==user.id).map(m=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return <option key={m.user_id} value={m.user_id}>{p?.display_name||"Member"}</option>;})}</select></label><button className="primary-button" type="submit">Create conversation</button></form>
  </section>
  <section className="page-stack"><div className="section-heading"><div><span className="eyebrow">YOUR INBOX</span><h2>Conversations</h2></div><span className="muted">{conversations?.length??0} threads</span></div>
   {conversations?.length?conversations.map(conversation=>{
    const thread=prepared.filter(m=>(messages??[]).some(raw=>raw.id===m.id&&raw.conversation_id===conversation.id)).sort((a,b)=>a.created_at.localeCompare(b.created_at));
    const people=(participants??[]).filter(p=>p.conversation_id===conversation.id);
    const names=people.filter(p=>p.user_id!==user.id).map(p=>{const profile=Array.isArray(p.profiles)?p.profiles[0]:p.profiles;return profile?.display_name||"Member";});
    const readers=people.map(p=>{const profile=Array.isArray(p.profiles)?p.profiles[0]:p.profiles;return {user_id:p.user_id,display_name:profile?.display_name||"Member",last_read_at:p.last_read_at};});
    const title=conversation.title||(conversation.kind==="private"?(names[0]||"Private chat"):"Mess group");
    return <article className="content-panel conversation-card" key={conversation.id}>
     <div className="panel-heading"><div><h2>{title}</h2><p>{conversation.kind} · {names.join(", ")}</p></div><form action={markConversationRead}><input type="hidden" name="conversation_id" value={conversation.id}/><button className="text-action" type="submit">Mark read</button></form></div>
     <RealtimeThread conversationId={conversation.id} messId={mess.id} userId={user.id} initialMessages={thread} readers={readers}/>
     <form action={sendMessage} className="send-message-form" encType="multipart/form-data"><input type="hidden" name="conversation_id" value={conversation.id}/><label className="sr-only" htmlFor={"message-"+conversation.id}>Message</label><input id={"message-"+conversation.id} name="body" maxLength={10000} placeholder="Write a message…"/><label className="attachment-picker">Attach<input type="file" name="attachment" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"/></label><button className="primary-button" type="submit">Send</button></form>
     <small className="muted">Attachments: images, PDF or text · maximum 10 MB</small>
    </article>;
   }):<section className="content-panel"><p className="empty-copy">No conversations yet. Start a group or private chat.</p></section>}
  </section>
 </div>;
}
