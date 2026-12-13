import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const allowedOrigin = Deno.env.get("APP_ORIGIN");
const cors = {
  "Access-Control-Allow-Origin": allowedOrigin ?? "null",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!allowedOrigin || (request.headers.get("origin") && request.headers.get("origin") !== allowedOrigin)) return json({ error: "Not allowed" }, 403);

  let body: { username?: string; password?: string };
  try { body = await request.json(); } catch { return json({ error: "Invalid credentials" }, 400); }
  const username = body.username?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  if (!/^[a-z0-9_]{3,24}$/.test(username) || password.length < 8 || password.length > 128) {
    return json({ error: "Invalid username or password" }, 400);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !serviceKey || !anonKey) return json({ error: "Authentication is not configured" }, 503);
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const sourceIp = request.headers.get("cf-connecting-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";
  const usernameHash = await sha256Hex("messhomie:username:" + username);
  const ipHash = await sha256Hex("messhomie:ip:" + sourceIp);
  const { data: allowed, error: limitError } = await admin.rpc("consume_username_login_limits", {
    p_username_hash: usernameHash,
    p_ip_hash: ipHash,
  });
  if (limitError) return json({ error: "Authentication is temporarily unavailable" }, 503);
  if (allowed !== true) return new Response(JSON.stringify({ error: "Too many login attempts. Try again in 15 minutes." }), {
    status: 429, headers: { ...cors, "Content-Type": "application/json", "Retry-After": "900" },
  });

  const { data: profile } = await admin.from("profiles").select("id").eq("username", username).maybeSingle();
  const { data: account } = profile
    ? await admin.auth.admin.getUserById(profile.id)
    : { data: { user: null } };
  const email = account?.user?.email ?? "unknown-user@messhub.invalid";
  const publicClient = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await publicClient.auth.signInWithPassword({ email, password });
  if (error || !data.session) return json({ error: "Invalid username or password" }, 401);
  await admin.rpc("clear_username_login_limit", { p_username_hash: usernameHash });
  return json({ session: data.session });
});
