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


    // ------------------------------------------------------------------
    // Boost sponsorisé ("Pub Économia") — débit SIMULÉ du portefeuille Ecocash.
    // Le vendeur booste UNIQUEMENT son annonce ou SA vidéo (vérification de
    // propriété côté serveur). Aucune vraie transaction Mobile Money n'est faite.
    // ------------------------------------------------------------------
    if (action === "boost") {
      const targetType = String(payload.targetType ?? "");
      const targetId = String(payload.targetId ?? "");
      const pkg = String(payload.package ?? "");
      const PACKAGES: Record<string, { amount: number; hours: number }> = {
        boost_24h: { amount: 1000, hours: 24 },
        boost_72h: { amount: 2500, hours: 72 },
        boost_7d: { amount: 5000, hours: 168 },
      };
      const chosen = PACKAGES[pkg];
      if (!chosen) return json({ error: "Forfait inconnu. Choisissez 24h, 3 jours ou 7 jours." }, 400);
      if (!["listing", "educational_video"].includes(targetType)) return json({ error: "Cible invalide." }, 400);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId)) {
        return json({ error: "Identifiant invalide." }, 400);
      }

      // Propriété de la cible : jamais le contenu d'un autre membre
      if (targetType === "listing") {
        const { data: target, error } = await admin.from("listings").select("id, seller_id").eq("id", targetId).maybeSingle();
        if (error || !target) return json({ error: "Annonce introuvable." }, 404);
        if (target.seller_id !== callerId) return json({ error: "Vous ne pouvez booster que vos propres annonces." }, 403);
      } else {
        const { data: target, error } = await admin.from("educational_videos").select("id, creator_id").eq("id", targetId).maybeSingle();
        if (error || !target) return json({ error: "Vidéo introuvable." }, 404);
        if (target.creator_id !== callerId) return json({ error: "Vous ne pouvez booster que vos propres vidéos." }, 403);
      }

      const { data: wallet, error: fetchError } = await admin
        .from("wallets")
        .select("balance")
        .eq("profile_id", callerId)
        .single();
      if (fetchError || !wallet) return json({ error: "Portefeuille introuvable." }, 404);
      if (Number(wallet.balance) < chosen.amount) {
        return json({ error: `Solde insuffisant : ${chosen.amount} XAF requis pour ce boost.` }, 409);
      }

      const newBalance = Number(wallet.balance) - chosen.amount;
      const { error: updateError } = await admin
        .from("wallets")
        .update({ balance: newBalance, updated_at: new Date().toISOString() })
        .eq("profile_id", callerId);
      if (updateError) return json({ error: "Le boost a échoué." }, 500);

      const endsAt = new Date(Date.now() + chosen.hours * 3600 * 1000).toISOString();
      const { error: placementError } = await admin.from("sponsored_placements").insert({
        advertiser_id: callerId,
        target_type: targetType,
        target_id: targetId,
        package_id: pkg,
        amount: chosen.amount,
        status: "active",
        ends_at: endsAt,
      });
      if (placementError) {
        // Remboursement simulé si le placement n'a pas pu être créé — jamais de débit perdu
        const { error: refundError } = await admin
          .from("wallets")
          .update({ balance: wallet.balance, updated_at: new Date().toISOString() })
          .eq("profile_id", callerId);
        if (refundError) console.error("boost placement + remboursement en échec", placementError, refundError);
        return json({ error: "Le boost n'a pas pu être enregistré. Votre solde n'a pas été débité." }, 500);
      }

      await admin.from("wallet_transactions").insert({
        profile_id: callerId,
        type: "boost",
        amount: chosen.amount,
        is_simulated: true,
      });
      await admin.from("admin_audit_log").insert({
        actor_id: callerId,
        actor_role: "seller",
        action: "boost_started",
        target_type: targetType,
        target_id: targetId,
        detail: { package: pkg, amount: chosen.amount, hours: chosen.hours },
      });

      return json({ balance: newBalance, ends_at: endsAt });
    }

    return json({ error: "Action inconnue." }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: "Une erreur inattendue est survenue." }, 500);
  }
});
