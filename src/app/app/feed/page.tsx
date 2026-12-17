import { LoadMoreLink } from "@/components/load-more-link";
import { PageNotice } from "@/components/page-notice";
import { EmptyState } from "@/components/empty-state";
import { ActionStateForm } from "@/components/action-state-form";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/submit-button";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { createPost } from "./actions";
export default async function FeedPage({searchParams}:{searchParams:Promise<{saved?:string;error?:string;before?:string}>}){
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 const supabase=await createClient();const params=await searchParams;
 let postQuery=supabase.from("feed_posts").select("id,body,visibility,created_at,author_id,profiles(display_name)").eq("mess_id",mess.id).order("created_at",{ascending:false});if(params.before)postQuery=postQuery.lt("created_at",params.before);
 const {data:postRows,error}=await postQuery.limit(51);const posts=(postRows??[]).slice(0,50);const hasMorePosts=(postRows??[]).length>50;
 if(error)throw new Error("Unable to load feed");
 return <div className="page-stack"><div className="section-heading"><div><span className="eyebrow">{mess.name.toUpperCase()}</span><h1>Community feed</h1><p className="muted">Updates and everyday moments from your mess.</p></div><span className="module-icon large" aria-hidden="true">▤</span></div>
 {params.saved&&<PageNotice kind="success">Post published.</PageNotice>}{params.error&&<PageNotice kind="error">Could not publish the post.</PageNotice>}
 <section className="content-panel"><div className="panel-heading"><div><h2>Share an update</h2><p>Keep your community in the loop.</p></div></div><ActionStateForm id="create-form" action={createPost} className="data-form single-form"><label>Message<textarea name="body" rows={4} required maxLength={5000} placeholder="What’s happening in your mess?"/></label><label>Visibility<select name="visibility"><option value="mess">All mess members</option>{["owner","first_manager","second_manager"].includes(mess.role)&&<option value="managers">Managers only</option>}</select></label><SubmitButton className="primary-button" type="submit">Publish update</SubmitButton></ActionStateForm></section>
 <section className="feed-list">{posts?.length?posts.map(post=>{const profile=Array.isArray(post.profiles)?post.profiles[0]:post.profiles;return <article className="content-panel feed-post" key={post.id}><div className="post-meta"><span className="avatar">{(profile?.display_name||"M").slice(0,1).toUpperCase()}</span><div><b>{profile?.display_name||"Member"}</b><small>{new Date(post.created_at).toLocaleString("en-BD",{timeZone:"Asia/Dhaka"})} · {post.visibility==="managers"?"Managers":"Mess"}</small></div></div><p>{post.body}</p></article>}):<section className="content-panel"><EmptyState title="Nothing here yet" description="No updates yet. Start the conversation." actionHref="#create-form" actionLabel="Share an update" /></section>}</section>

 {hasMorePosts&&posts.length>0&&<LoadMoreLink href={"/app/feed?before="+encodeURIComponent(posts[posts.length-1].created_at)} label="Load older updates"/>}
 </div>;
}
