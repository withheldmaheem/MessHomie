import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const allowedOrigin = Deno.env.get("APP_ORIGIN");
const cors = {
  "Access-Control-Allow-Origin": allowedOrigin ?? "null",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const origin = request.headers.get("origin");
  if (!allowedOrigin) return json({ error: "Registration service is not configured" }, 503);
  if (origin && origin !== allowedOrigin) return json({ error: "Origin not allowed" }, 403);

  let body: { token?: string; name?: string; username?: string; email?: string; password?: string };
  try { body = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const token = body.token?.trim() ?? "";
  const name = body.name?.trim() ?? "";
  const username = body.username?.trim().toLowerCase() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  if (token.length < 24 || token.length > 256 || name.length < 2 || name.length > 80 ||
      !/^[a-z0-9_]{3,24}$/.test(username) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 10 || password.length > 128) {
    return json({ error: "Invalid registration details" }, 400);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Registration service is not configured" }, 503);
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const tokenBytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", tokenBytes);
  const tokenHash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { display_name: name, username },
  });
  if (createError || !created.user) return json({ error: "Could not create account. Check the email, username and try again." }, 400);

  const { error: redeemError } = await admin.rpc("redeem_mess_invitation", {
    p_token_hash: tokenHash, p_email: email, p_user_id: created.user.id,
  });
  if (redeemError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return json({ error: "Invitation is invalid, expired, revoked, already used, or does not match this email." }, 400);
  }
  return json({ success: true, message: "Account created. You can now sign in." }, 201);
});
