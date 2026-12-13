"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { dhakaLocalDateTimeSchema, isoDateSchema } from "@/lib/validation";
import { parseTakaToPaisa } from "@/lib/finance";

const createSchema = z.object({
  title: z.string().trim().min(3).max(120),
  amount: z.string().max(18).optional(),
  due_at: dhakaLocalDateTimeSchema,
  recurrence_frequency: z.enum(["none","monthly","quarterly","yearly"]),
  recurrence_until: isoDateSchema.optional(),
  assigned_to: z.string().uuid().optional(),
});
const statusSchema = z.object({ id: z.string().uuid(), status: z.enum(["paid", "dismissed", "pending"]) });

export async function createBillReminder(formData: FormData) {
  const parsed = createSchema.safeParse({
    title: formData.get("title"),
    amount: formData.get("amount") || undefined,
    due_at: formData.get("due_at"),
    recurrence_frequency: formData.get("recurrence_frequency") ?? "none",
    recurrence_until: formData.get("recurrence_until") || undefined,
    assigned_to: formData.get("assigned_to") || undefined,
  });
  if (!parsed.success) redirect("/app/bills?error=invalid");
  if (parsed.data.recurrence_until && parsed.data.recurrence_until < parsed.data.due_at.slice(0, 10)) {
    redirect("/app/bills?error=recurrence-date");
  }
  const mess = await getCurrentMess();
  if (!mess || !["owner", "first_manager", "second_manager"].includes(mess.role)) redirect("/app/bills?error=forbidden");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  let amount: string | null = null;
  if (parsed.data.amount) {
    try { const value = parseTakaToPaisa(parsed.data.amount); if (value < 0n || value > 9223372036854775807n) throw new Error(); amount = value.toString(); }
    catch { redirect("/app/bills?error=amount"); }
  }
  if(parsed.data.assigned_to){
    const {data:assignee}=await supabase.from("mess_memberships").select("user_id")
      .eq("mess_id",mess.id).eq("user_id",parsed.data.assigned_to).eq("status","active").maybeSingle();
    if(!assignee)redirect("/app/bills?error=assignee");
  }
  const due = new Date(`${parsed.data.due_at}:00+06:00`);
  if (!Number.isFinite(due.getTime())) redirect("/app/bills?error=date");
  const coreRecord = {
    mess_id: mess.id, created_by: user.id, title: parsed.data.title,
    amount_paisa: amount, due_at: due.toISOString(), assigned_to: parsed.data.assigned_to ?? null,
  };
  const { error } = await supabase.from("bill_reminders").insert({
    ...coreRecord,
    recurrence_frequency: parsed.data.recurrence_frequency,
    recurrence_until: parsed.data.recurrence_until ?? null,
  });
  if (error) {
    const recurrenceSchemaMissing = ["PGRST204", "42703"].includes(error.code)
      && /recurrence_frequency|recurrence_until/i.test(error.message);
    if (recurrenceSchemaMissing && parsed.data.recurrence_frequency === "none" && !parsed.data.recurrence_until) {
      const fallback = await supabase.from("bill_reminders").insert(coreRecord);
      if (fallback.error) redirect("/app/bills?error=create");
    } else if (recurrenceSchemaMissing) {
      redirect("/app/bills?error=recurrence-unavailable");
    } else {
      redirect("/app/bills?error=create");
    }
  }
  redirect("/app/bills?saved=1");
}

export async function updateBillStatus(formData: FormData) {
  const parsed = statusSchema.safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) redirect("/app/bills?error=invalid-status");
  const mess = await getCurrentMess();
  if (!mess || !["owner", "first_manager", "second_manager"].includes(mess.role)) redirect("/app/bills?error=forbidden");
  const supabase = await createClient();
  const { error } = await supabase.from("bill_reminders").update({ status: parsed.data.status })
    .eq("id", parsed.data.id).eq("mess_id", mess.id);
  if (error) redirect("/app/bills?error=update");
  redirect("/app/bills?updated=1");
}
