"use server";
import { randomBytes,createHash } from "node:crypto";
import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import type { FormActionState } from "@/lib/action-state";
type InvitationActionState=FormActionState&{token?:string};
export async function createInvitation(formData:FormData):Promise<InvitationActionState>{
 const schema=z.object({email_hint:z.string().trim().email().max(254).optional().or(z.literal("")),role:z.literal("member"),hours:z.coerce.number().int().min(1).max(720)});
 const parsed=schema.safeParse({email_hint:formData.get("email_hint")||"",role:formData.get("role"),hours:formData.get("hours")});
 if(!parsed.success){
  const fieldErrors:Record<string,string>={};
  for(const issue of parsed.error.issues){const key=String(issue.path[0]??"form");fieldErrors[key]=issue.message;}
  return {ok:false,fieldErrors,message:"Check the highlighted fields and try again."};
 }
 const mess=await getCurrentMess();if(!mess)return {ok:false,fieldErrors:{form:"No active mess selected."},message:"Invitation could not be created."};
 if(!["owner","first_manager","second_manager"].includes(mess.role))return {ok:false,fieldErrors:{form:"Only Owners and Managers can create invitations."},message:"You do not have permission to create invitations."};
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return {ok:false,fieldErrors:{form:"Sign in again."},message:"Your session has expired."};
 const token=randomBytes(32).toString("base64url");
 const token_hash=createHash("sha256").update(token).digest("hex");
 const expires_at=new Date(Date.now()+parsed.data.hours*60*60*1000).toISOString();
 const {error}=await supabase.from("mess_invitations").insert({mess_id:mess.id,token_hash,email_hint:parsed.data.email_hint||null,intended_role:parsed.data.role,expires_at,created_by:user.id});
 if(error)return {ok:false,fieldErrors:{form:"Invitation could not be created. Check whether the role is allowed."},message:"Invitation could not be created."};
 return {ok:true,fieldErrors:{},token};
}
export async function revokeInvitation(formData:FormData){
 const id=z.string().uuid().safeParse(formData.get("invitation_id"));
 if(!id.success)redirect("/app/invitations?error=invalid-revoke");
 const mess=await getCurrentMess();
 if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))redirect("/app/invitations?error=forbidden");
 const supabase=await createClient();
 const {data,error}=await supabase.from("mess_invitations")
  .update({revoked_at:new Date().toISOString()})
  .eq("id",id.data).eq("mess_id",mess.id).is("redeemed_at",null).is("revoked_at",null)
  .select("id").maybeSingle();
 if(error||!data)redirect("/app/invitations?error=revoke");
 redirect("/app/invitations?revoked=1");
}
export async function offboardMember(formData:FormData){
 const schema=z.object({user_id:z.string().uuid(),reason:z.string().trim().min(5).max(300)});
 const parsed=schema.safeParse({user_id:formData.get("user_id"),reason:formData.get("reason")});
 if(!parsed.success)redirect("/app/invitations?error=offboard-invalid");
 const mess=await getCurrentMess();
 if(!mess||mess.role!=="owner")redirect("/app/invitations?error=forbidden");
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/auth/sign-in");
 if(parsed.data.user_id===user.id)redirect("/app/invitations?error=offboard-self");
 const {error}=await supabase.rpc("offboard_mess_member",{
  p_mess_id:mess.id,p_member_user_id:parsed.data.user_id,p_reason:parsed.data.reason
 });
 if(error)redirect("/app/invitations?error=offboard");
 redirect("/app/invitations?offboarded=1");
}
