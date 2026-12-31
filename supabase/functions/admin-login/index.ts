import { createClient } from "npm:@supabase/supabase-js@2";

// Porte d'entrée unique du compte administrateur ECONOMIA.
// 1) Throttle AVANT toute vérification de mot de passe (5 échecs / 15 min par e-mail).
// 2) Vérification du mot de passe via GoTrue (jamais de mot de passe stocké ici).
// 3) Vérification de la CLASSE admin (table admin_role_grants, lectures via service role).
// 4) Tentatives enregistrées (succès et échecs) dans admin_login_attempts.
// La MFA TOTP est ensuite vérifiée côté client (aal2) puis admin_session_open().

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }

  const email = String((payload as { email?: unknown })?.email ?? "").trim().toLowerCase();
  const password = String((payload as { password?: unknown })?.password ?? "");
  if (!email || !password || password.length < 8) {
    return json({ error: "invalid_credentials" }, 401);
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    null;
  const userAgent = request.headers.get("user-agent");

  const anonRpc = (fn: string, args: Record<string, unknown>) =>
    fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
    });

  const recordAttempt = (success: boolean) =>
    anonRpc("admin_record_login_attempt", {
      p_email: email,
      p_success: success,
      p_ip: ip,
      p_user_agent: userAgent,
    }).catch(() => undefined);

  // 1. Throttle — avant même de toucher à GoTrue.
  try {
    const throttleRes = await anonRpc("admin_login_throttle", { p_email: email });
    const throttle = (await throttleRes.json()) as Array<{ allowed: boolean; retry_after_seconds: number }> | { allowed: boolean; retry_after_seconds: number };
    const row = Array.isArray(throttle) ? throttle[0] : throttle;
    if (row && row.allowed === false) {
      await recordAttempt(false);
      return json({ error: "locked", retry_after_seconds: row.retry_after_seconds ?? 900 }, 429);
    }
  } catch {
    // Si le throttle est illisible, on refuse plutôt que de laisser passer en aveugle.
    return json({ error: "throttle_unavailable" }, 503);
  }

  // 2. Mot de passe via GoTrue.
  const tokenRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!tokenRes.ok) {
    await recordAttempt(false);
    return json({ error: "invalid_credentials" }, 401);
  }

  const tokens = (await tokenRes.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    user: { id: string; email?: string };
  };

  // 3. La classe admin est distincte : pas de rôle octroyé → pas d'entrée.
  if (!SERVICE_ROLE_KEY) {
    await recordAttempt(false);
    return json({ error: "admin_check_unavailable" }, 503);
  }

  const serviceClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: grants, error: grantsError } = await serviceClient
    .from("admin_role_grants")
    .select("role")
    .eq("user_id", tokens.user.id);

  const roles = !grantsError && Array.isArray(grants) ? grants.map((grant: { role: string }) => grant.role) : [];

  if (roles.length === 0) {
    await recordAttempt(false);
    return json({ error: "not_admin" }, 403);
  }

  await recordAttempt(true);

  return json({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_in: tokens.expires_in,
    user: { id: tokens.user.id, email: tokens.user.email ?? email },
    roles,
  });
});
