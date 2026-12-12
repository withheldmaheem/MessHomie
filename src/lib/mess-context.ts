import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type MessSummary = { id: string; name: string; slug: string; role: string };
export async function getUserMesses(): Promise<MessSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("mess_memberships")
    .select("mess_id, role, messes(id,name,slug)")
    .eq("status", "active");
  if (error) throw new Error("Unable to load your mess memberships");
  return (data ?? []).flatMap((row) => {
    const mess = Array.isArray(row.messes) ? row.messes[0] : row.messes;
    return mess ? [{ id: mess.id, name: mess.name, slug: mess.slug, role: row.role }] : [];
  });
}
export async function getCurrentMess(): Promise<MessSummary | null> {
  const messes = await getUserMesses();
  if (messes.length === 0) return null;
  const store = await cookies();
  const selected = store.get("messhub_active_mess")?.value;
  return messes.find((mess) => mess.id === selected) ?? messes[0];
}
