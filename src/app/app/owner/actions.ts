"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { monthStartSchema } from "@/lib/validation";

const schema = z.object({
  user_id: z.string().uuid(),
  role: z.enum(["first_manager", "second_manager"]),
  month_start: z.string().regex(/^\\d{4}-\\d{2}-01$/),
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
