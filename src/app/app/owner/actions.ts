"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { monthStartSchema } from "@/lib/validation";

const messNameSchema = z.object({ name: z.string().trim().min(2).max(80) });

export async function updateMessName(formData: FormData) {
  const parsed = messNameSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) redirect("/app/owner?error=invalid-name");
  const mess = await getCurrentMess();
  if (!mess || mess.role !== "owner") redirect("/app/owner?error=forbidden");
  const supabase = await createClient();
  const { error } = await supabase.from("messes").update({ name: parsed.data.name }).eq("id", mess.id);
  if (error) redirect("/app/owner?error=mess-update");
  redirect("/app/owner?updated=1");
}

const schema = z.object({
  user_id: z.string().uuid(),
  role: z.enum(["first_manager", "second_manager"]),
  month_start: monthStartSchema,
  mode: z.enum(["direct", "after_vote"]),
});
export async function appointManager(formData: FormData) {
  const parsed = schema.safeParse({
    user_id: formData.get("user_id"), role: formData.get("role"),
    month_start: formData.get("month_start"), mode: formData.get("mode"),
  });
  if (!parsed.success) redirect("/app/owner?error=invalid");
  const mess = await getCurrentMess();
  if (!mess || mess.role !== "owner") redirect("/app/owner?error=forbidden");
  const supabase = await createClient();
  const { error } = await supabase.rpc("appoint_monthly_manager", {
    p_mess_id: mess.id,
    p_month_start: parsed.data.month_start,
    p_appointee_user_id: parsed.data.user_id,
    p_role: parsed.data.role,
    p_appointment_mode: parsed.data.mode,
  });
  if (error) redirect("/app/owner?error=appointment");
  redirect("/app/owner?appointed=1");
}
