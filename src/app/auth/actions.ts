"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const credentials = z.object({ email: z.string().email().max(254), password: z.string().min(8).max(128) });
export async function signIn(formData: FormData) {
  const parsed = credentials.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) redirect("/auth/sign-in?error=invalid-input");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) redirect("/auth/sign-in?error=authentication-failed");
  redirect("/app");
}
const registration = z.object({
  token: z.string().trim().min(24).max(256),
  name: z.string().trim().min(2).max(80),
  email: z.string().email().max(254),
  password: z.string().min(10).max(128),
});
export async function signUp(formData: FormData) {
  const parsed = registration.safeParse({
    token: formData.get("token"), name: formData.get("name"),
    email: formData.get("email"), password: formData.get("password"),
  });
  if (!parsed.success) redirect("/auth/sign-up?error=invalid-input");
  // Token redemption is intentionally server-side only; the secure atomic RPC is added with the invitation migration.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("redeem_mess_invitation", {
    p_token: parsed.data.token,
    p_display_name: parsed.data.name,
    p_email: parsed.data.email,
    p_password: parsed.data.password,
  });
  if (error || !data) redirect("/auth/sign-up?error=invitation-invalid");
  redirect("/auth/sign-in?registered=1");
}
