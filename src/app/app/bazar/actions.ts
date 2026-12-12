"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
const listSchema=z.object({title:z.string().trim().min(2).max(100),needed_on:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()});
const itemSchema=z.object({list_id:z.string().uuid(),name:z.string().trim().min(1).max(100),quantity:z.coerce.number().positive().max(100000),unit:z.string().trim().min(1).max(20)});
export async function createBazarList(formData:FormData){
 const parsed=listSchema.safeParse({title:formData.get("title"),needed_on:formData.get("needed_on")||undefined});if(!parsed.success)redirect("/app/bazar?error=invalid");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("bazar_lists").insert({mess_id:mess.id,created_by:user.id,...parsed.data});if(error)redirect("/app/bazar?error=create");redirect("/app/bazar?saved=1");
}
export async function addBazarItem(formData:FormData){
 const parsed=itemSchema.safeParse({list_id:formData.get("list_id"),name:formData.get("name"),quantity:formData.get("quantity"),unit:formData.get("unit")});if(!parsed.success)redirect("/app/bazar?error=invalid-item");
 const mess=await getCurrentMess();if(!mess)redirect("/app/setup");const supabase=await createClient();
 const {error}=await supabase.from("bazar_items").insert({mess_id:mess.id,...parsed.data});if(error)redirect("/app/bazar?error=add-item");redirect("/app/bazar?saved=1");
}
