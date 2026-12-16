import Link from "next/link";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createConversation,markConversationRead } from "./actions";
import { OfflineComposer } from "./offline-composer";
import { RealtimeThread } from "./realtime-thread";
import { REACTIONS } from "@/lib/messages";

type SearchParams={created?:string;sent?:string;conversation?:string;before?:string;read?:string;edited?:string;deleted?:string;reacted?:string;error?:string};
export default async function MessagesPage({searchParams}:{searchParams:Promise<SearchParams>}){
 const params=await searchParams;
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 const supabase=await createClient();
 const [{data:conversations,error},{data:members,error:memberError},{data:{user}}]=await Promise.all([
  supabase.from("conversations").select("id,kind,title,created_at").eq("mess_id",mess.id).order("created_at",{ascending:false}).limit(50),
  supabase.from("mess_memberships").select("user_id,profiles(display_name)").eq("mess_id",mess.id).eq("status","active"),
  supabase.auth.getUser()
 ]);
 if(error||memberError)throw new Error("Unable to load conversations");if(!user)redirect("/auth/sign-in");
 const ids=(conversations??[]).map(c=>c.id);
 const {data:participants}=ids.length?await supabase.from("conversation_members").select("conversation_id,user_id,last_read_at,profiles(display_name)").eq("mess_id",mess.id).in("conversation_id",ids):{data:[]};
 const activeConversation=(conversations??[]).find(c=>c.id===params.conversation);
 const activeId=activeConversation?.id;
 const activeParticipants=(participants??[]).filter(p=>p.conversation_id===activeId);
 const ownMembership=activeParticipants.find(p=>p.user_id===user.id);
 const unreadCounts=await Promise.all((conversations??[]).map(async conversation=>{
  const own=(participants??[]).find(p=>p.conversation_id===conversation.id&&p.user_id===user.id);
  let query=supabase.from("messages").select("id",{count:"exact",head:true}).eq("mess_id",mess.id).eq("conversation_id",conversation.id);
  if(own?.last_read_at)query=query.gt("created_at",own.last_read_at);
  else query=query.neq("sender_id",user.id);
  const result=await query;
  return [conversation.id,result.count??0] as const;
 }));
 const unreadByConversation=new Map(unreadCounts);
 let messages:Awaited<ReturnType<typeof loadMessages>>=[];
 async function loadMessages(){return await supabase.from("messages").select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at,attachment_path,attachment_name,attachment_mime_type,profiles(display_name)").eq("mess_id",mess.id).eq("conversation_id",activeId!).order("created_at",{ascending:false}).limit(50);}
 let hasOlder=false;let totalMessages=0;
 if(activeId){
  let messageQuery=supabase.from("messages").select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at,attachment_path,attachment_name,attachment_mime_type,profiles(display_name)").eq("mess_id",mess.id).eq("conversation_id",activeId).order("created_at",{ascending:false}).limit(50);
  if(params.before)messageQuery=messageQuery.lt("created_at",params.before);
  const [{data:rows},{count}]=await Promise.all([
   messageQuery,
   supabase.from("messages").select("id",{count:"exact",head:true}).eq("mess_id",mess.id).eq("conversation_id",activeId)
  ]);
  messages=rows??[];hasOlder=messages.length===50;totalMessages=count??0;
 }
 const messageIds=messages.map(m=>m.id);
 const {data:reactions}=messageIds.length?await supabase.from("message_reactions").select("message_id,user_id,reaction").in("message_id",messageIds):{data:[]};
 const prepared=await Promise.all(messages.map(async m=>{
  const profile=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;
  const {data:signed}=m.attachment_path?await supabase.storage.from("messhub-chat").createSignedUrl(m.attachment_path,300):{data:null};
  const messageReactions=(reactions??[]).filter(r=>r.message_id===m.id);
  const reactionSummary=REACTIONS.map(reaction=>({reaction,count:messageReactions.filter(r=>r.reaction===reaction).length,mine:messageReactions.some(r=>r.reaction===reaction&&r.user_id===user.id)}));
  return {id:m.id,sender_id:m.sender_id,body:m.body,created_at:m.created_at,edited_at:m.edited_at,deleted_at:m.deleted_at,attachment_name:m.attachment_name,attachment_mime_type:m.attachment_mime_type,attachmentUrl:signed?.signedUrl??null,senderName:profile?.display_name||"Member",reactions:reactionSummary};
 }));
 const readers=activeParticipants.map(p=>{const profile=Array.isArray(p.profiles)?p.profiles[0]:p.profiles;return {user_id:p.user_id,display_name:profile?.display_name||"Member",last_read_at:p.last_read_at};});
 const peopleFor=(conversationId:string)=> (participants??[]).filter(p=>p.conversation_id===conversationId);
 const namesFor=(conversationId:string)=>peopleFor(conversationId).filter(p=>p.user_id!==user.id).map(p=>{const profile=Array.isArray(p.profiles)?p.profiles[0]:p.profiles;return profile?.display_name||"Member";});
 const titleFor=(conversation:{title:string|null;kind:string},conversationId:string)=>conversation.title||(conversation.kind==="private"?(namesFor(conversationId)[0]||"Private chat"):"Mess group");
 const oldestMessage=messages.at(-1);
 const olderHref=activeId&&oldestMessage?"/app/messages?conversation="+activeId+"&before="+encodeURIComponent(oldestMessage.created_at):null;

 return <div className="page-stack">
  <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · COMMUNICATION</span><h1>Messages</h1><p className="muted">Private and group conversations with live updates, attachments and read receipts.</p></div><span className="module-icon large" aria-hidden="true">▱</span></div>
  {params.created&&<p className="notice-success" role="status">Conversation created.</p>}{params.sent&&<p className="notice-success" role="status">Message sent.</p>}{params.read&&<p className="notice-success" role="status">Conversation marked as read.</p>}{params.edited&&<p className="notice-success" role="status">Message edited.</p>}{params.deleted&&<p className="notice-success" role="status">Message deleted.</p>}{params.reacted&&<p className="notice-success" role="status">Reaction updated.</p>}{params.error&&<p className="notice-error" role="alert">Could not complete the messaging action. Check the file size, message window and conversation access.</p>}
  <section className="content-panel"><div className="panel-heading"><div><h2>Start a conversation</h2><p>Private chat requires one other active member. Group chat supports multiple members.</p></div></div>
   <form action={createConversation} className="data-form"><label>Conversation type<select name="kind"><option value="group">Mess group</option><option value="private">Private · one-to-one</option></select></label><label>Group title (optional)<input name="title" maxLength={100} placeholder="Kitchen planning"/></label><label className="form-wide">Add active members<select name="member_ids" multiple required size={Math.min(6,Math.max(3,members?.length??3))}>{(members??[]).filter(m=>m.user_id!==user.id).map(m=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return <option key={m.user_id} value={m.user_id}>{p?.display_name||"Member"}</option>;})}</select></label><SubmitButton className="primary-button" type="submit">Create conversation</SubmitButton></form>
  </section>
  <section className="content-panel">
   <div className="panel-heading"><div><span className="eyebrow">YOUR INBOX</span><h2>Conversations</h2></div><span className="muted">{conversations?.length??0} threads</span></div>
   {conversations?.length?<div className="conversation-list">{conversations.map(conversation=>{
    const title=titleFor(conversation,conversation.id);const unread=unreadByConversation.get(conversation.id)??0;
    return <Link className={activeId===conversation.id?"conversation-link active":"conversation-link"} href={"/app/messages?conversation="+conversation.id} key={conversation.id}>
     <span><b>{title}</b><small>{conversation.kind} · {namesFor(conversation.id).join(", ")||"You"}</small></span>
     {unread>0&&<span className="unread-count" aria-label={unread+" unread messages"}>{unread>99?"99+":unread}</span>}
    </Link>;
   })}</div>:<p className="empty-copy">No conversations yet. Start a group or private chat.</p>}
  </section>
  {activeConversation&&activeId?<section className="content-panel conversation-card">
   <div className="panel-heading"><div><h2>{titleFor(activeConversation,activeId)}</h2><p>{activeConversation.kind} · {namesFor(activeId).join(", ")}</p></div><form action={markConversationRead}><input type="hidden" name="conversation_id" value={activeId}/><SubmitButton className="text-action" type="submit">Mark read</SubmitButton></form></div>
   <p className="muted">{totalMessages} messages in this conversation · showing up to 50</p>
   {hasOlder&&olderHref&&<Link className="secondary-button load-older" href={olderHref}>Load older messages</Link>}
   <RealtimeThread conversationId={activeId} messId={mess.id} userId={user.id} initialMessages={prepared} readers={readers}/>
   <OfflineComposer conversationId={activeId} userId={user.id} clearDraft={params.sent==="1"&&params.conversation===activeId}/>
   <small className="muted">Attachments: images, PDF or text · maximum 10 MB</small>
  </section>:<section className="content-panel"><p className="empty-copy">Choose a conversation to view its messages. Only the selected conversation is loaded and subscribed to in real time.</p></section>}
 </div>;
}
