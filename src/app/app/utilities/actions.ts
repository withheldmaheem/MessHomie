"use server";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMess } from "@/lib/mess-context";
import { parseTakaToPaisa } from "@/lib/finance";
import { isoDateSchema } from "@/lib/validation";
import { formError, zodFieldErrors, type FormActionState } from "@/lib/action-state";

function vaultKey() {
  const raw = process.env.MESSHUB_VAULT_KEY;
  if (!raw) throw new Error("MESSHUB_VAULT_KEY is not configured");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("MESSHUB_VAULT_KEY must decode to exactly 32 bytes");
  return key;
}
function encryptSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", vaultKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64") }.${cipher.getAuthTag().toString("base64")}.${encrypted.toString("base64")}`;
}
function decryptSecret(value: string) {
  const [version, ivText, tagText, dataText] = value.split(".");
  if (version !== "v1" || !ivText || !tagText || !dataText) throw new Error("Unsupported vault ciphertext");
  const decipher = createDecipheriv("aes-256-gcm", vaultKey(), Buffer.from(ivText, "base64"));
  decipher.setAuthTag(Buffer.from(tagText, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataText, "base64")), decipher.final()]).toString("utf8");
}

const schema = z.object({
  utility_type: z.enum(["wifi", "electricity", "gas", "water", "internet", "other"]),
  label: z.string().trim().min(2).max(100),
  provider: z.string().trim().max(100).optional(),
  account_reference: z.string().trim().max(120).optional(),
  monthly_cost: z.string().max(18).optional(),
  renewal_date: isoDateSchema.optional(),
  secret: z.string().max(500).optional(),
});
export async function createUtility(_previous:FormActionState,formData:FormData):Promise<FormActionState>{
 const parsed=schema.safeParse({utility_type:formData.get("utility_type"),label:formData.get("label"),provider:formData.get("provider")||undefined,account_reference:formData.get("account_reference")||undefined,monthly_cost:formData.get("monthly_cost")||undefined,renewal_date:formData.get("renewal_date")||undefined,secret:formData.get("secret")||undefined});
 if(!parsed.success)return zodFieldErrors(parsed.error);
 const mess=await getCurrentMess();if(!mess||!["owner","first_manager","second_manager"].includes(mess.role))return formError("Only an owner or manager can add a utility.");
 let amount:string|null=null;if(parsed.data.monthly_cost){try{const value=parseTakaToPaisa(parsed.data.monthly_cost);if(value<0n||value>9223372036854775807n)throw new Error();amount=value.toString();}catch{return {ok:false,fieldErrors:{monthly_cost:"Enter a valid non-negative amount."},message:"Please correct the monthly cost."};}}
 if(parsed.data.secret&&parsed.data.utility_type!=="wifi")return {ok:false,fieldErrors:{secret:"A password can only be saved for Wi-Fi."},message:"Please correct the secret field."};
 let encrypted:string|null=null;if(parsed.data.secret){try{encrypted=encryptSecret(parsed.data.secret)}catch{return formError("The secure vault is not configured correctly. Contact the owner.");}}
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/auth/sign-in");
 const {error}=await supabase.from("utilities").insert({mess_id:mess.id,created_by:user.id,utility_type:parsed.data.utility_type,label:parsed.data.label,provider:parsed.data.provider??null,account_reference:parsed.data.account_reference??null,monthly_cost_paisa:amount,renewal_date:parsed.data.renewal_date??null,secret_value_encrypted:encrypted});
 if(error)return formError("The utility could not be saved. Please try again.");
 redirect("/app/utilities?saved=1");
}

export async function revealWifiPassword(utilityId: string): Promise<string | null> {
  const id = z.string().uuid().safeParse(utilityId);
  if (!id.success) throw new Error("Invalid utility reference");
  const mess = await getCurrentMess();
  if (!mess) throw new Error("Active mess membership required");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in required");
  const { data, error } = await supabase.rpc("get_utility_secret", { p_utility_id: id.data });
  if (error) throw new Error("Wi-Fi credential is unavailable");
  if (!data) return null;
  try { return decryptSecret(data); }
  catch { throw new Error("Unable to decrypt Wi-Fi credential. Check vault configuration."); }
}
