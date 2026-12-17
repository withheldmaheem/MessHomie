import { EmptyState } from "@/components/empty-state";
import { PageNotice } from "@/components/page-notice";
import { LoadMoreLink } from "@/components/load-more-link";
import { ActionStateForm } from "@/components/action-state-form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createConversation,markConversationRead } from "./actions";
import { OfflineComposer } from "./offline-composer";
import { RealtimeThread } from "./realtime-thread";
import { REACTIONS } from "@/lib/messages";

type SearchParams={created?:string;sent?:string;conversation?:string;before?:string;conversationsBefore?:string;read?:string;edited?:string;deleted?:string;reacted?:string;error?:string};
export default async function MessagesPage({searchParams}:{searchParams:Promise<SearchParams>}){
 const params=await searchParams;
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const messId=mess.id;
 const supabase=await createClient();
 let conversationQuery=supabase.from("conversations").select("id,kind,title,created_at").eq("mess_id",messId).order("created_at",{ascending:false});
 if(params.conversationsBefore)conversationQuery=conversationQuery.lt("created_at",params.conversationsBefore);
 const [{data:conversationRows,error},{data:members,error:memberError},{data:{user}}]=await Promise.all([
  conversationQuery.limit(51),
  supabase.from("mess_memberships").select("user_id,profiles(display_name)").eq("mess_id",messId).eq("status","active"),
  supabase.auth.getUser()
 ]);
 if(error||memberError)throw new Error("Unable to load conversations");if(!user)redirect("/auth/sign-in");
 const hasMoreConversations=(conversationRows??[]).length>50;
 const conversationPage=(conversationRows??[]).slice(0,50);
 const ids=conversationPage.map(c=>c.id);
 const {data:participants}=ids.length?await supabase.from("conversation_members").select("conversation_id,user_id,last_read_at,profiles(display_name)").eq("mess_id",messId).in("conversation_id",ids):{data:[]};
 const activeConversation=conversationPage.find(c=>c.id===params.conversation);
 const activeId=activeConversation?.id;
 const activeParticipants=(participants??[]).filter(p=>p.conversation_id===activeId);
 const unreadCounts=await Promise.all(conversationPage.map(async conversation=>{
  const own=(participants??[]).find(p=>p.conversation_id===conversation.id&&p.user_id===user.id);
  let query=supabase.from("messages").select("id",{count:"exact",head:true}).eq("mess_id",messId).eq("conversation_id",conversation.id);
  if(own?.last_read_at)query=query.gt("created_at",own.last_read_at);
  else query=query.neq("sender_id",user.id);
  const result=await query;
  return [conversation.id,result.count??0] as const;
 }));
 const unreadByConversation=new Map(unreadCounts);
 async function loadMessages(){
  if(!activeId)return [];
  let messageQuery=supabase.from("messages").select("id,conversation_id,sender_id,body,created_at,edited_at,deleted_at,attachment_path,attachment_name,attachment_mime_type,profiles(display_name)").eq("mess_id",messId).eq("conversation_id",activeId).order("created_at",{ascending:false}).limit(50);
  if(params.before)messageQuery=messageQuery.lt("created_at",params.before);
  const [{data:rows},{count}]=await Promise.all([
   messageQuery,
   supabase.from("messages").select("id",{count:"exact",head:true}).eq("mess_id",messId).eq("conversation_id",activeId)
  ]);
  hasOlder=Boolean(rows&&rows.length===50);totalMessages=count??0;
  return rows??[];
 }
 let hasOlder=false;let totalMessages=0;
 const messages=await loadMessages();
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
 const oldestMessage=messages[messages.length-1];
 const olderHref=activeId&&oldestMessage?"/app/messages?conversation="+activeId+"&before="+encodeURIComponent(oldestMessage.created_at):null;

 return <div className="page-stack">
  <div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()} · COMMUNICATION</span><h1>Messages</h1><p className="muted">Private and group conversations with live updates, attachments and read receipts.</p></div><span className="module-icon large" aria-hidden="true">▱</span></div>
  {params.created&&<PageNotice kind="success">Conversation created.</PageNotice>}{params.sent&&<PageNotice kind="success">Message sent.</PageNotice>}{params.read&&<PageNotice kind="success">Conversation marked as read.</PageNotice>}{params.edited&&<PageNotice kind="success">Message edited.</PageNotice>}{params.deleted&&<PageNotice kind="success">Message deleted.</PageNotice>}{params.reacted&&<PageNotice kind="success">Reaction updated.</PageNotice>}{params.error&&<PageNotice kind="error">Could not complete the messaging action. Check the file size, message window and conversation access.</PageNotice>}
  <section className="content-panel"><div className="panel-heading"><div><h2>Start a conversation</h2><p>Private chat requires one other active member. Group chat supports multiple members.</p></div></div>
   <ActionStateForm id="create-form" action={createConversation} className="data-form"><label>Conversation type<select name="kind"><option value="group">Mess group</option><option value="private">Private · one-to-one</option></select></label><label>Group title (optional)<input name="title" maxLength={100} placeholder="Kitchen planning"/></label><label className="form-wide">Add active members<select name="member_ids" multiple required size={Math.min(6,Math.max(3,members?.length??3))}>{(members??[]).filter(m=>m.user_id!==user.id).map(m=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles;return <option key={m.user_id} value={m.user_id}>{p?.display_name||"Member"}</option>;})}</select></label><SubmitButton className="primary-button" type="submit">Create conversation</SubmitButton></ActionStateForm>
  </section>
  <section className="content-panel">
   <div className="panel-heading"><div><span className="eyebrow">YOUR INBOX</span><h2>Conversations</h2></div><span className="muted">{conversations?.length??0} threads</span></div>
   {conversationPage.length?<div className="conversation-list">{conversationPage.map(conversation=>{
    const title=titleFor(conversation,conversation.id);const unread=unreadByConversation.get(conversation.id)??0;
    return <Link className={activeId===conversation.id?"conversation-link active":"conversation-link"} href={"/app/messages?conversation="+conversation.id} key={conversation.id}>
     <span><b>{title}</b><small>{conversation.kind} · {namesFor(conversation.id).join(", ")||"You"}</small></span>
     {unread>0&&<span className="unread-count" aria-label={unread+" unread messages"}>{unread>99?"99+":unread}</span>}
    </Link>;
   })}</div>:<EmptyState title="Nothing here yet" description="No conversations yet. Start a group or private chat." actionHref="#create-form" actionLabel="Start a conversation" />}
   {hasMoreConversations&&conversationPage.length>0&&<LoadMoreLink href={"/app/messages?conversationsBefore="+encodeURIComponent(conversationPage[conversationPage.length-1].created_at)} label="Load older conversations"/>}
  </section>
  {activeConversation&&activeId?<section className="content-panel conversation-card">
   <div className="panel-heading"><div><h2>{titleFor(activeConversation,activeId)}</h2><p>{activeConversation.kind} · {namesFor(activeId).join(", ")}</p></div><ActionStateForm action={markConversationRead}><input type="hidden" name="conversation_id" value={activeId}/><SubmitButton className="text-action" type="submit">Mark read</SubmitButton></ActionStateForm></div>
   <p className="muted">{totalMessages} messages in this conversation · showing up to 50</p>
   {hasOlder&&olderHref&&<Link className="secondary-button load-older" href={olderHref}>Load older messages</Link>}
   <RealtimeThread key={activeId} conversationId={activeId} messId={messId} userId={user.id} initialMessages={prepared} readers={readers}/>
   <OfflineComposer conversationId={activeId} userId={user.id} clearDraft={params.sent==="1"&&params.conversation===activeId}/>
   <small className="muted">Attachments: images, PDF or text · maximum 10 MB</small>
  </section>:<section className="content-panel"><EmptyState title="Nothing here yet" description="Choose a conversation to view its messages. Only the selected conversation is loaded and subscribed to in real time." /></section>}
 </div>;
}
