"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const credentials=z.object({identifier:z.string().trim().min(3).max(254),password:z.string().min(8).max(128)});
export async function signIn(formData:FormData){
 const parsed=credentials.safeParse({identifier:formData.get("identifier"),password:formData.get("password")});
 if(!parsed.success)redirect("/auth/sign-in?error=invalid-input");
 const supabase=await createClient();
 if(parsed.data.identifier.includes("@")){
  const {error}=await supabase.auth.signInWithPassword({email:parsed.data.identifier,password:parsed.data.password});
  if(error)redirect("/auth/sign-in?error=authentication-failed");
 }else{
  if(!/^[a-z0-9_]{3,24}$/i.test(parsed.data.identifier))redirect("/auth/sign-in?error=authentication-failed");
  const {data,error}=await supabase.functions.invoke("username-login",{body:{username:parsed.data.identifier,password:parsed.data.password}});
  if(error||!data?.session?.access_token||!data?.session?.refresh_token)redirect("/auth/sign-in?error=authentication-failed");
  const {error:sessionError}=await supabase.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
  if(sessionError)redirect("/auth/sign-in?error=authentication-failed");
 }
 redirect("/app");
}
export async function signOut(){
 const supabase=await createClient();await supabase.auth.signOut();redirect("/auth/sign-in");
}
const registration=z.object({
 token:z.string().trim().min(24).max(256),
 name:z.string().trim().min(2).max(80),
 username:z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/),
 email:z.string().email().max(254),
 password:z.string().min(10).max(128)
});
export async function signUp(formData:FormData){
 const parsed=registration.safeParse({token:formData.get("token"),name:formData.get("name"),username:formData.get("username"),email:formData.get("email"),password:formData.get("password")});
 if(!parsed.success)redirect("/auth/sign-up?error=invalid-input");
 const supabase=await createClient();const {error}=await supabase.functions.invoke("invite-register",{body:parsed.data});
 if(error)redirect("/auth/sign-up?error=invitation-registration-failed");
 redirect("/auth/sign-in?registered=1");
}
const resetRequest=z.object({email:z.string().email().max(254)});
export async function requestPasswordReset(formData:FormData){
 const parsed=resetRequest.safeParse({email:formData.get("email")});
 if(!parsed.success)redirect("/auth/forgot-password?error=invalid");
 const origin=process.env.APP_ORIGIN;
 if(!origin)redirect("/auth/forgot-password?error=configuration");
 const supabase=await createClient();
 await supabase.auth.resetPasswordForEmail(parsed.data.email,{redirectTo:new URL("/auth/reset-password",origin).toString()});
 redirect("/auth/forgot-password?sent=1");
}
const passwordUpdate=z.object({password:z.string().min(10).max(128),confirm:z.string().min(10).max(128)}).refine(v=>v.password===v.confirm,{path:["confirm"]});
export async function updatePassword(formData:FormData){
 const parsed=passwordUpdate.safeParse({password:formData.get("password"),confirm:formData.get("confirm")});
 if(!parsed.success)redirect("/auth/reset-password?error=invalid");
 const supabase=await createClient();const {error}=await supabase.auth.updateUser({password:parsed.data.password});
 if(error)redirect("/auth/reset-password?error=update");
 redirect("/app?passwordUpdated=1");
}
