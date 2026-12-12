"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";

const conversationSchema = z.object({
  kind: z.enum(["group", "private"]),
  title: z.string().trim().max(100).optional(),
  member_ids: z.array(z.string().uuid()).min(1).max(100),
});
const messageSchema = z.object({
  conversation_id: z.string().uuid(),
  body: z.string().trim().min(1).max(10000),
});
export async function createConversation(formData: FormData) {
  const parsed = conversationSchema.safeParse({
    kind: formData.get("kind"),
    title: formData.get("title") || undefined,
    member_ids: formData.getAll("member_ids"),
  });
  if (!parsed.success || (parsed.data.kind === "private" && parsed.data.member_ids.length !== 1)) redirect("/app/messages?error=participants");
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.rpc("create_conversation", {
    p_mess_id: mess.id, p_kind: parsed.data.kind,
    p_title: parsed.data.title ?? null, p_member_ids: parsed.data.member_ids,
  });
  if (error) redirect("/app/messages?error=create");
  redirect("/app/messages?created=1");
}
export async function sendMessage(formData: FormData) {
  const parsed = messageSchema.safeParse({
    conversation_id: formData.get("conversation_id"),
    body: formData.get("body"),
  });
  if (!parsed.success) redirect("/app/messages?error=message");
  const mess = await getCurrentMess();
  if (!mess) redirect("/app/setup");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const { error } = await supabase.from("messages").insert({
    mess_id: mess.id, conversation_id: parsed.data.conversation_id,
    sender_id: user.id, body: parsed.data.body,
  });
  if (error) redirect("/app/messages?error=send");
  redirect("/app/messages?sent=1");
}
export async function markConversationRead(formData: FormData) {
  const id = z.string().uuid().safeParse(formData.get("conversation_id"));
  if (!id.success) redirect("/app/messages?error=conversation");
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_conversation_read", { p_conversation_id: id.data });
  if (error) redirect("/app/messages?error=read");
  redirect("/app/messages?read=1");
}
