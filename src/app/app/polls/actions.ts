"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { dhakaLocalDateTimeSchema, dhakaLocalDateTimeToIso } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";
const createSchema=z.object({question:z.string().trim().min(5).max(240),options:z.string().max(1200),allow_multiple:z.enum(["yes","no"]),closes_at:dhakaLocalDateTimeSchema.optional()});
export async function createPoll(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=createSchema.safeParse({question:formData.get("question"),options:formData.get("options"),allow_multiple:formData.get("allow_multiple"),closes_at:formData.get("closes_at")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const options=[...new Set(parsed.data.options.split("\n").map(x=>x.trim()).filter(Boolean))];
 if(options.length<2||options.length>12)return {ok:false,fieldErrors:{options:"Enter between 2 and 12 distinct options, one per line."},message:"Please correct the poll options."};
 let closesAt:string|null=null;
 if(parsed.data.closes_at){const parsedClose=dhakaLocalDateTimeToIso(parsed.data.closes_at);if(!parsedClose||new Date(parsedClose).getTime()<=Date.now())return {ok:false,fieldErrors:{closes_at:"Choose a valid future time in Bangladesh."},message:"The closing time must be in the future."};closesAt=parsedClose;}
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before creating a poll.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("polls").insert({mess_id:mess.id,created_by:user.id,question:parsed.data.question,options,allow_multiple:parsed.data.allow_multiple==="yes",closes_at:closesAt});
 if(error)return formError("The poll could not be created. Please try again.");
 redirect("/app/polls?saved=1");
}
export async function castVote(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const pollId=z.string().uuid().safeParse(formData.get("poll_id"));
 if(!pollId.success)return formError("This poll reference is invalid.");
 const selected=formData.getAll("option").map(String).map(Number);
 if(!selected.length||selected.some(x=>!Number.isInteger(x)||x<0||x>11)||new Set(selected).size!==selected.length)return {ok:false,fieldErrors:{option:"Choose at least one valid option."},message:"Please select a valid poll response."};
 const mess=await getCurrentMess();if(!mess)return formError("Select an active mess before voting.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {data:poll,error}=await supabase.from("polls").select("id,options,allow_multiple,closes_at").eq("id",pollId.data).eq("mess_id",mess.id).single();
 if(error||!poll)return formError("This poll could not be found.");
 if(poll.closes_at&&new Date(poll.closes_at).getTime()<=Date.now())return formError("This poll is closed.");
 if(selected.some(x=>x>=poll.options.length)||(selected.length>1&&!poll.allow_multiple))return {ok:false,fieldErrors:{option:"This poll accepts only the available options and voting mode."},message:"Please update your selection."};
 const {error:voteError}=await supabase.from("poll_votes").upsert({mess_id:mess.id,poll_id:poll.id,user_id:user.id,selected_options:selected,updated_at:new Date().toISOString()},{onConflict:"poll_id,user_id"});
 if(voteError)return formError("Your vote could not be saved. Please try again.");
 redirect("/app/polls?voted=1");
}
