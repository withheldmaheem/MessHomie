"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";

const mealInput = z.object({
  meal_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot: z.enum(["breakfast","lunch","dinner"]),
  units: z.coerce.number().int().min(0).max(5000),
  note: z.string().trim().max(200).optional(),
});
export async function saveMeal(formData: FormData) {
  const parsed = mealInput.safeParse({
    meal_date: formData.get("meal_date"), slot: formData.get("slot"),
    units: formData.get("units"), note: formData.get("note") || undefined,
  });
  if (!parsed.success) redirect("/app/meals?error=invalid-entry");
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("meal_entries").upsert({
    mess_id: mess.id, user_id: user.id, meal_date: parsed.data.meal_date,
    slot: parsed.data.slot, units_milli: parsed.data.units,
    note: parsed.data.note ?? null, source: "manual", recorded_by: user.id,
    updated_at: new Date().toISOString(),
  }, { onConflict: "mess_id,user_id,meal_date,slot" });
  if (error) redirect("/app/meals?error=save-failed");
  redirect("/app/meals?saved=1");
}
