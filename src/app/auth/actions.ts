"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const credentials=z.object({identifier:z.string().trim().min(3).max(254),password:z.string().min(8).max(128)});
export async function signIn(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=credentials.safeParse({identifier:formData.get("identifier"),password:formData.get("password")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();
 if(parsed.data.identifier.includes("@")){
  const {error}=await supabase.auth.signInWithPassword({email:parsed.data.identifier,password:parsed.data.password});
  if(error)return formError("Incorrect username/email or password.");
 }else{
  if(!/^[a-z0-9_]{3,24}$/i.test(parsed.data.identifier))return {ok:false,fieldErrors:{identifier:"Enter a valid username or email address."},message:"Please check your sign-in details."};
  const {data,error}=await supabase.functions.invoke("username-login",{body:{username:parsed.data.identifier,password:parsed.data.password}});
  if(error||!data?.session?.access_token||!data?.session?.refresh_token)return formError("Incorrect username/email or password.");
  const {error:sessionError}=await supabase.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
  if(sessionError)return formError("Your session could not be started. Please try again.");
 }
 redirect("/app");
}

export async function signOut(_previous:FormActionState,_formData:FormData):Promise<FormActionState>{
 const supabase=await createClient();const {error}=await supabase.auth.signOut();if(error)return formError("You could not be signed out. Please try again.");redirect("/auth/sign-in");
}
const registration=z.object({
 token:z.string().trim().min(24).max(256),
 name:z.string().trim().min(2).max(80),
 username:z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/),
 email:z.string().email().max(254),
 password:z.string().min(10).max(128)
});
export async function signUp(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=registration.safeParse({token:formData.get("token"),name:formData.get("name"),username:formData.get("username"),email:formData.get("email"),password:formData.get("password")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.functions.invoke("invite-register",{body:parsed.data});
 if(error)return formError("Registration could not be completed. Check the invitation details and try again.");
 redirect("/auth/sign-in?registered=1");
}

const resetRequest=z.object({email:z.string().email().max(254)});
export async function requestPasswordReset(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=resetRequest.safeParse({email:formData.get("email")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const origin=process.env.APP_ORIGIN;if(!origin)return formError("Password recovery is not configured. Contact the workspace administrator.");
 const supabase=await createClient();
 const {error}=await supabase.auth.resetPasswordForEmail(parsed.data.email,{redirectTo:new URL("/auth/reset-password",origin).toString()});
 if(error)return formError("The recovery request could not be sent. Please try again.");
 redirect("/auth/forgot-password?sent=1");
}

const passwordUpdate=z.object({password:z.string().min(10).max(128),confirm:z.string().min(10).max(128)}).refine(v=>v.password===v.confirm,{path:["confirm"],message:"Passwords must match."});
export async function updatePassword(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=passwordUpdate.safeParse({password:formData.get("password"),confirm:formData.get("confirm")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const {error}=await supabase.auth.updateUser({password:parsed.data.password});
 if(error)return formError("The password could not be updated. Your recovery session may have expired.");
 redirect("/app?passwordUpdated=1");
}
