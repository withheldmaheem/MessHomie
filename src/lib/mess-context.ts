import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { resolveEffectiveMessRole } from "@/lib/roles";

export type MessSummary = { id: string; name: string; slug: string; role: string };

function currentDhakaMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  return year + "-" + month + "-01";
}

// React cache deduplicates this work within a single server render/request only.
// It does not persist user or tenant data across requests.
export const getUserMesses = cache(async function getUserMessesCached(): Promise<MessSummary[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  // The same-mess directory policy intentionally lets members read other
  // membership rows. Always scope this role-resolution query to the caller.
  const { data, error } = await supabase.from("mess_memberships")
    .select("mess_id,role,messes(id,name,slug)")
    .eq("user_id", user.id)
    .eq("status", "active");
  if (error) throw new Error("Unable to load your mess memberships");

  const { data: appointments, error: appointmentError } = await supabase.from("manager_appointments")
    .select("mess_id,appointed_role")
    .eq("appointee_user_id", user.id)
    .eq("month_start", currentDhakaMonth());
  if (appointmentError) throw new Error("Unable to load current manager appointments");

  const roleByMess = new Map((appointments ?? []).map((appointment) => [appointment.mess_id, appointment.appointed_role]));
  return (data ?? []).flatMap((row) => {
    const mess = Array.isArray(row.messes) ? row.messes[0] : row.messes;
    if (!mess) return [];
    const role = resolveEffectiveMessRole(row.role, roleByMess.get(row.mess_id));
    return [{ id: mess.id, name: mess.name, slug: mess.slug, role }];
  });
});

export const getCurrentMess = cache(async function getCurrentMessCached(): Promise<MessSummary | null> {
  const messes = await getUserMesses();
  if (messes.length === 0) return null;
  const store = await cookies();
  const selected = store.get("messhub_active_mess")?.value;
  return messes.find((mess) => mess.id === selected) ?? messes[0];
});
