import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type MessSummary = { id: string; name: string; slug: string; role: string };
function currentDhakaMonth(){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit"}).formatToParts(new Date());
  const year=parts.find(p=>p.type==="year")?.value??"";
  const month=parts.find(p=>p.type==="month")?.value??"";
  return year+"-"+month+"-01";
}
export async function getUserMesses(): Promise<MessSummary[]> {
  const supabase = await createClient();
  const [{data,error},{data:{user}}]=await Promise.all([
    supabase.from("mess_memberships").select("mess_id,role,messes(id,name,slug)").eq("status","active"),
    supabase.auth.getUser()
  ]);
  if (error) throw new Error("Unable to load your mess memberships");
  if(!user)return [];
  const {data:appointments,error:appointmentError}=await supabase.from("manager_appointments")
    .select("mess_id,appointed_role").eq("appointee_user_id",user.id).eq("month_start",currentDhakaMonth());
  if(appointmentError)throw new Error("Unable to load current manager appointments");
  const roleByMess=new Map((appointments??[]).map(a=>[a.mess_id,a.appointed_role]));
  return (data ?? []).flatMap((row) => {
    const mess = Array.isArray(row.messes) ? row.messes[0] : row.messes;
    if(!mess)return [];
    const role=row.role==="owner"?"owner":roleByMess.get(row.mess_id)??(row.role==="archived_member"?"archived_member":"member");
    return [{ id: mess.id, name: mess.name, slug: mess.slug, role }];
  });
}
export async function getCurrentMess(): Promise<MessSummary | null> {
  const messes = await getUserMesses();
  if (messes.length === 0) return null;
  const store = await cookies();
  const selected = store.get("messhub_active_mess")?.value;
  return messes.find((mess) => mess.id === selected) ?? messes[0];
}
