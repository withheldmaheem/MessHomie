"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getUserMesses } from "@/lib/mess-context";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

const messSchema = z.object({ name: z.string().trim().min(2).max(80) });
function makeSlug(value: string) {
  const slug = value.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48);
  return slug || "my-mess";
}
export async function createMess(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=messSchema.safeParse({name:formData.get("name")});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const supabase=await createClient();const base=makeSlug(parsed.data.name);const slug=`${base}-${crypto.randomUUID().slice(0,8)}`;
 const {data,error}=await supabase.rpc("create_mess",{p_name:parsed.data.name,p_slug:slug});
 if(error||!data)return formError("The workspace could not be created. Please try again.");
 const store=await cookies();store.set("messhub_active_mess",data,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:60*60*24*365});
 redirect("/app");
}

export async function setActiveMess(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const id=z.string().uuid().safeParse(formData.get("mess_id"));
 if(!id.success)return formError("Choose a valid workspace.");
 const messes=await getUserMesses();
 if(!messes.some((mess)=>mess.id===id.data))return formError("You no longer have access to that workspace.");
 const store=await cookies();
 store.set("messhub_active_mess",id.data,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:60*60*24*365});
 redirect("/app");
}
