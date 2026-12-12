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
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/auth/sign-in");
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
  const supabase = await createClient();
  const { error } = await supabase.functions.invoke("invite-register", { body: parsed.data });
  if (error) redirect("/auth/sign-up?error=invitation-registration-failed");
  redirect("/auth/sign-in?registered=1");
}
