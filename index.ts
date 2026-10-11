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

// Limites raisonnables pour un simulateur (évite les tests avec des montants absurdes).
const MIN_AMOUNT = 100;
const MAX_DEPOSIT = 5_000_000;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return json({ error: "Fonction non configurée." }, 503);
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const authHeader = request.headers.get("Authorization") ?? "";
  const jwt = authHeader.replace("Bearer ", "");
  const { data: authData, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !authData.user) return json({ error: "Authentification requise." }, 401);
  const callerId = authData.user.id;

  try {
    const payload = await request.json();
    const action = String(payload.action ?? "");

    // ------------------------------------------------------------------
    // Solde + historique des mouvements
    // ------------------------------------------------------------------
    if (action === "get_balance") {
      const { data: wallet, error } = await admin
        .from("wallets")
        .select("balance, currency, updated_at")
        .eq("profile_id", callerId)
        .single();
      if (error) return json({ error: "Portefeuille introuvable." }, 404);

      const { data: transactions } = await admin
        .from("wallet_transactions")
        .select("id, type, amount, related_order_id, is_simulated, created_at")
        .eq("profile_id", callerId)
        .order("created_at", { ascending: false })
        .limit(20);

      return json({ wallet, transactions: transactions ?? [] });
    }

    // ------------------------------------------------------------------
    // Dépôt simulé (aucun vrai prestataire de paiement branché)
    // ------------------------------------------------------------------
    if (action === "deposit") {
      const amount = Number(payload.amount ?? 0);
      if (!Number.isFinite(amount) || amount < MIN_AMOUNT || amount > MAX_DEPOSIT) {
        return json({ error: `Le montant doit être compris entre ${MIN_AMOUNT} et ${MAX_DEPOSIT} XAF.` }, 400);
      }

      const { data: wallet, error: fetchError } = await admin
        .from("wallets")
        .select("balance")
        .eq("profile_id", callerId)
        .single();
      if (fetchError || !wallet) return json({ error: "Portefeuille introuvable." }, 404);

      const newBalance = Number(wallet.balance) + amount;
      const { error: updateError } = await admin
        .from("wallets")
        .update({ balance: newBalance, updated_at: new Date().toISOString() })
        .eq("profile_id", callerId);
      if (updateError) return json({ error: "Le dépôt a échoué." }, 500);

      await admin.from("wallet_transactions").insert({ profile_id: callerId, type: "deposit", amount, is_simulated: true });

      return json({ balance: newBalance });
    }

    // ------------------------------------------------------------------
    // Retrait simulé (le solde diminue, aucun vrai virement n'est fait)
    // ------------------------------------------------------------------
    if (action === "withdraw") {
      const amount = Number(payload.amount ?? 0);
      if (!Number.isFinite(amount) || amount < MIN_AMOUNT) {
        return json({ error: `Le montant minimum de retrait est ${MIN_AMOUNT} XAF.` }, 400);
      }

      const { data: wallet, error: fetchError } = await admin
        .from("wallets")
        .select("balance")
        .eq("profile_id", callerId)
        .single();
      if (fetchError || !wallet) return json({ error: "Portefeuille introuvable." }, 404);
      if (Number(wallet.balance) < amount) return json({ error: "Solde insuffisant pour ce retrait." }, 409);

      const newBalance = Number(wallet.balance) - amount;
      const { error: updateError } = await admin
        .from("wallets")
        .update({ balance: newBalance, updated_at: new Date().toISOString() })
        .eq("profile_id", callerId);
      if (updateError) return json({ error: "Le retrait a échoué." }, 500);

      await admin.from("wallet_transactions").insert({ profile_id: callerId, type: "withdrawal", amount, is_simulated: true });

      return json({ balance: newBalance });
    }

    return json({ error: "Action inconnue." }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: "Une erreur inattendue est survenue." }, 500);
  }
});
