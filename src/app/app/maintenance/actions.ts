"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";

const createSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().max(3000).optional(),
  category: z.string().trim().min(2).max(40),
  priority: z.enum(["low", "normal", "high", "urgent"]),
});
const updateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "in_progress", "blocked", "resolved", "closed"]),
});

export async function createMaintenanceTicket(formData: FormData) {
  const parsed = createSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    category: formData.get("category"),
    priority: formData.get("priority"),
  });
  if (!parsed.success) redirect("/app/maintenance?error=invalid");
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("maintenance_tickets").insert({
    mess_id: mess.id, reported_by: user.id, ...parsed.data,
    description: parsed.data.description ?? null,
  });
  if (error) redirect("/app/maintenance?error=create");
  redirect("/app/maintenance?saved=1");
}

export async function updateMaintenanceTicket(formData: FormData) {
  const parsed = updateSchema.safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) redirect("/app/maintenance?error=invalid-update");
  const mess = await getCurrentMess();
  if (!mess || !["owner", "first_manager", "second_manager"].includes(mess.role)) redirect("/app/maintenance?error=forbidden");
  const supabase = await createClient();
  const { error } = await supabase.from("maintenance_tickets").update({
    status: parsed.data.status,
    resolved_at: ["resolved", "closed"].includes(parsed.data.status) ? new Date().toISOString() : null,
  }).eq("id", parsed.data.id).eq("mess_id", mess.id);
  if (error) redirect("/app/maintenance?error=update");
  redirect("/app/maintenance?updated=1");
}
