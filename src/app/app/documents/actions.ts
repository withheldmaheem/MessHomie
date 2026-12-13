"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";

const metadataSchema = z.object({
  title: z.string().trim().min(2).max(160),
  visibility: z.enum(["all_members", "managers"]),
});
const allowedTypes = new Set([
  "application/pdf", "image/jpeg", "image/png", "image/webp", "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);
const maxBytes = 20 * 1024 * 1024;

export async function uploadDocument(formData: FormData) {
  const parsed = metadataSchema.safeParse({
    title: formData.get("title"), visibility: formData.get("visibility"),
  });
  const file = formData.get("file");
  if (!parsed.success || !(file instanceof File) || file.size < 1 || file.size > maxBytes || !allowedTypes.has(file.type)) {
    redirect("/app/documents?error=file");
  }
  const mess = await getCurrentMess();
  if (!mess || !["owner", "first_manager", "second_manager"].includes(mess.role)) redirect("/app/documents?error=forbidden");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");
  const safeName = file.name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-100) || "document";
  const path = `${mess.id}/${crypto.randomUUID()}/${safeName}`;
  const { error: uploadError } = await supabase.storage.from("messhub-documents").upload(path, file, {
    contentType: file.type, upsert: false,
  });
  if (uploadError) redirect("/app/documents?error=upload");
  const { error: rowError } = await supabase.from("documents").insert({
    mess_id: mess.id, title: parsed.data.title, storage_path: path,
    mime_type: file.type, byte_size: file.size,
    visibility: parsed.data.visibility, uploaded_by: user.id,
  });
  if (rowError) {
    await supabase.storage.from("messhub-documents").remove([path]);
    redirect("/app/documents?error=metadata");
  }
  redirect("/app/documents?saved=1");
}
