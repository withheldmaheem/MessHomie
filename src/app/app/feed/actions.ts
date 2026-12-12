"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
const schema=z.object({body:z.string().trim().min(1).max(5000),visibility:z.enum(["mess","managers"])});
export async function createPost(formData:FormData){
 const parsed=schema.safeParse({body:formData.get("body"),visibility:formData.get("visibility")});
 if(!parsed.success)redirect("/app/feed?error=invalid");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("feed_posts").insert({mess_id:mess.id,author_id:user.id,...parsed.data});
 if(error)redirect("/app/feed?error=save");redirect("/app/feed?saved=1");
}
