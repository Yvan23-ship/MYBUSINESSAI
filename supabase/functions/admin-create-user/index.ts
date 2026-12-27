import { createClient } from "npm:@supabase/supabase-js@2";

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

const ALLOWED_ROLES = new Set(["buyer", "seller", "producer", "service_provider", "entrepreneur", "creator"]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Crée un compte "certifié" (is_verified = true) réservé aux administrateurs d'Économia.
// verify_jwt = false côté plateforme : la fonction vérifie elle-même l'appelant.
Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return json({ error: "Fonction non configurée." }, 503);
  const admin = createClient(supabaseUrl, serviceRoleKey);

  // --- Authentification + autorisation (admin uniquement) --------------------
  const authHeader = request.headers.get("Authorization") ?? "";
  const jwt = authHeader.replace("Bearer ", "");
  if (!jwt) return json({ error: "Authentification requise." }, 401);

  const { data: authData, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !authData.user) return json({ error: "Authentification requise." }, 401);

  const { data: callerProfile, error: callerError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .single();
  if (callerError || callerProfile?.role !== "admin") {
    return json({ error: "Accès réservé aux administrateurs." }, 403);
  }

  // --- Validation des entrées -------------------------------------------------
  try {
    const payload = await request.json();
    const email = String(payload.email ?? "").trim().toLowerCase();
    const password = String(payload.password ?? "");
    const displayName = String(payload.displayName ?? "").trim();
    const role = String(payload.role ?? "seller").trim();

    if (!EMAIL_RE.test(email)) return json({ error: "Adresse e-mail invalide." }, 400);
    if (password.length < 8) return json({ error: "Le mot de passe doit contenir au moins 8 caractères." }, 400);
    if (displayName.length < 2 || displayName.length > 100) {
      return json({ error: "Le nom affiché doit contenir entre 2 et 100 caractères." }, 400);
    }
    if (!ALLOWED_ROLES.has(role)) return json({ error: "Rôle non autorisé." }, 400);

    // --- Création du compte (email confirmé d'office) -------------------------
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName, role },
    });
    if (createError || !created.user) {
      const message = createError?.message ?? "Création du compte impossible.";
      const status = /already|registered|exists/i.test(message) ? 409 : 400;
      return json({ error: message }, status);
    }
    const userId = created.user.id;

    // --- Profil certifié : le trigger handle_new_user a déjà créé la ligne ----
    // On force display_name, role et is_verified = true (création par un admin).
    const { error: profileError } = await admin
      .from("profiles")
      .upsert(
        { id: userId, display_name: displayName, role, is_verified: true },
        { onConflict: "id" },
      );
    if (profileError) {
      // Le compte auth existe mais le profil n'a pas pu être certifié : on le signale clairement.
      return json({ error: `Compte créé (${userId}) mais certification du profil échouée : ${profileError.message}` }, 500);
    }

    return json({
      user: { id: userId, email, displayName, role, isVerified: true },
    });
  } catch (error) {
    console.error(error);
    return json({ error: "Une erreur inattendue est survenue." }, 500);
  }
});
