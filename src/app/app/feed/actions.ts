"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
const schema=z.object({body:z.string().trim().min(1).max(5000),visibility:z.enum(["mess","managers"])});
export async function createPost(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=schema.safeParse({body:formData.get("body"),visibility:formData.get("visibility")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before publishing.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("feed_posts").insert({mess_id:mess.id,author_id:user.id,...parsed.data});
 if(error)return formError("The update could not be published. Please try again.");
 redirect("/app/feed?saved=1");
}
