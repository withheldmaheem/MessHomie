"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { isoDateSchema } from "@/lib/validation";

const requestSchema = z.object({
  starts_on: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/),
  ends_on: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/),
  reason: z.string().trim().max(500).optional(),
});
const reviewSchema = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
});

export async function submitLeaveRequest(formData: FormData) {
  const parsed = requestSchema.safeParse({
    starts_on: formData.get("starts_on"),
    ends_on: formData.get("ends_on"),
    reason: formData.get("reason") || undefined,
  });
  if (!parsed.success || parsed.data.ends_on < parsed.data.starts_on) redirect("/app/leave?error=dates");
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("leave_requests").insert({
    mess_id: mess.id,
    user_id: user.id,
    ...parsed.data,
    reason: parsed.data.reason ?? null,
  });
  if (error) redirect("/app/leave?error=submit");
  redirect("/app/leave?saved=1");
}

export async function reviewLeaveRequest(formData: FormData) {
  const parsed = reviewSchema.safeParse({
    id: formData.get("id"),
    decision: formData.get("decision"),
  });
  if (!parsed.success) redirect("/app/leave?error=invalid-review");
  const mess = await getCurrentMess();
  if (!mess || !["owner", "first_manager", "second_manager"].includes(mess.role)) redirect("/app/leave?error=forbidden");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("leave_requests").update({
    status: parsed.data.decision,
    reviewed_by: user.id,
    reviewed_at: new Date().toISOString(),
  }).eq("id", parsed.data.id).eq("mess_id", mess.id).eq("status", "pending").neq("user_id", user.id);
  if (error) redirect("/app/leave?error=review");
  redirect("/app/leave?reviewed=1");
}
