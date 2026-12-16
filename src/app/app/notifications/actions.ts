"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const idSchema = z.string().uuid();

export async function markNotificationRead(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const id=idSchema.safeParse(formData.get("id"));if(!id.success)return formError("The notification reference is invalid.");
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before updating notifications.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("id",id.data).eq("mess_id",mess.id).eq("user_id",user.id).is("read_at",null);
 if(error)return formError("The notification could not be marked as read.");
 redirect("/app/notifications?updated=1");
}

export async function markAllNotificationsRead(_previous:FormActionState,_formData:FormData):Promise<FormActionState>{
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before updating notifications.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("mess_id",mess.id).eq("user_id",user.id).is("read_at",null);
 if(error)return formError("Notifications could not be marked as read.");
 redirect("/app/notifications?updated=1");
}

const pushSchema=z.object({endpoint:z.string().url().max(2048),p256dh:z.string().min(20).max(512),auth_secret:z.string().min(10).max(512),expiration_time:z.number().nullable().optional(),user_agent:z.string().max(500).optional()});
export async function savePushSubscription(payload:unknown){
 const parsed=pushSchema.safeParse(payload);if(!parsed.success)return {ok:false,error:"Invalid browser subscription."};
 const mess=await getCurrentMess();if(!mess)return {ok:false,error:"No active mess selected."};
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return {ok:false,error:"Sign in again."};
 const {error}=await supabase.from("push_subscriptions").upsert({mess_id:mess.id,user_id:user.id,endpoint:parsed.data.endpoint,p256dh:parsed.data.p256dh,auth_secret:parsed.data.auth_secret,expiration_time:parsed.data.expiration_time?new Date(parsed.data.expiration_time).toISOString():null,user_agent:parsed.data.user_agent??null,last_seen_at:new Date().toISOString()},{onConflict:"endpoint"});
 if(error)return {ok:false,error:"Could not save this device subscription."};return {ok:true};
}
export async function removePushSubscription(endpoint:string){
 const parsed=z.string().url().max(2048).safeParse(endpoint);if(!parsed.success)return {ok:false};
 const mess=await getCurrentMess();if(!mess)return {ok:false};const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return {ok:false};
 const {error}=await supabase.from("push_subscriptions").delete().eq("mess_id",mess.id).eq("user_id",user.id).eq("endpoint",parsed.data);if(error)return {ok:false};return {ok:true};
}

export async function sendTestPush():Promise<{ok:boolean;message:string}>{
 const mess=await getCurrentMess();if(!mess)return {ok:false,message:"No active mess selected."};
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return {ok:false,message:"Sign in again."};
 const {data:notification,error}=await supabase.from("notifications").insert({mess_id:mess.id,user_id:user.id,kind:"push_test",title:"MessHub push is working",body:"This device successfully received a test notification.",target_path:"/app/notifications"}).select("id").single();
 if(error||!notification)return {ok:false,message:"Could not create a test notification."};
 const {data,error:pushError}=await supabase.functions.invoke("dispatch-notification-push",{body:{notification_id:notification.id}});
 if(pushError)return {ok:false,message:"Push delivery failed. Check the VAPID configuration and Edge Function."};
 if(!data?.sent && !data?.failed)return {ok:false,message:"No active push subscription was found for this device."};
 if(data?.failed)return {ok:false,message:"Push delivery was partial: "+Number(data.sent||0)+" sent, "+Number(data.failed||0)+" failed. Check the Edge Function logs."};
 return {ok:true,message:"Test push sent to "+data.sent+" device(s)."};
}
