import { supabase } from "./supabase";

export type AiMessage = { role: "user" | "assistant"; content: string };

export async function askEconomiaAssistant(message: string, history: AiMessage[]) {
  if (!supabase) {
    throw new Error("L'IA doit d'abord être connectée à Supabase. Consultez GUIDE_INSTALLATION.md.");
  }

  const { data, error } = await supabase.functions.invoke("ai-assistant", {
    body: { message, history },
  });

  if (error) throw new Error(error.message || "Impossible de joindre l'assistant.");
  if (data?.error) throw new Error(String(data.error));
  if (!data?.answer) throw new Error("Réponse IA vide.");
  return String(data.answer);
}

// ------------------------------------------------------------------
// Historique persistant des conversations avec Éco (par utilisateur).
// Chaque compte retrouve son fil de discussion d'une session à l'autre.
// ------------------------------------------------------------------

/**
 * Récupère la conversation la plus récente de l'utilisateur connecté,
 * ou en crée une nouvelle s'il n'en a aucune. Retourne null si non connecté
 * (l'assistant reste alors utilisable, simplement sans historique persistant).
 */
export async function getOrCreateConversation(): Promise<string | null> {
  if (!supabase) { console.warn("[Éco] Supabase non configuré, pas d'historique."); return null; }
  const { data: authData, error: authErr } = await supabase.auth.getUser();
  if (authErr) console.error("[Éco] Erreur auth.getUser() :", authErr);
  if (!authData.user) { console.warn("[Éco] Aucun utilisateur connecté, pas d'historique persistant."); return null; }
  console.log("[Éco] Utilisateur connecté :", authData.user.id);

  const { data: existing, error: fetchError } = await supabase
    .from("ai_conversations")
    .select("id")
    .eq("user_id", authData.user.id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (fetchError) { console.error("[Éco] Erreur lecture conversation IA :", fetchError); return null; }
  if (existing) { console.log("[Éco] Conversation existante trouvée :", existing.id); return existing.id; }

  const { data: created, error } = await supabase
    .from("ai_conversations")
    .insert({ user_id: authData.user.id, title: "Conversation avec Éco" })
    .select("id")
    .single();

  if (error) { console.error("[Éco] Erreur création conversation IA :", error); return null; }
  console.log("[Éco] Nouvelle conversation créée :", created.id);
  return created.id;
}

/**
 * Charge l'historique complet d'une conversation, dans l'ordre chronologique.
 */
export async function loadConversationMessages(conversationId: string): Promise<AiMessage[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("ai_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error || !data) return [];
  return data.map((row) => ({ role: row.role as "user" | "assistant", content: row.content }));
}

/**
 * Enregistre un message (utilisateur ou assistant) dans l'historique persistant.
 * Échoue silencieusement si l'utilisateur n'est pas connecté — l'assistant
 * doit rester utilisable même sans compte.
 */
export async function saveConversationMessage(conversationId: string, role: "user" | "assistant", content: string) {
  if (!supabase) return;
  const { error: updateError } = await supabase.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
  if (updateError) console.error("Erreur mise à jour conversation IA :", updateError);
  const { error: insertError } = await supabase.from("ai_messages").insert({ conversation_id: conversationId, role, content });
  if (insertError) console.error("Erreur sauvegarde message IA :", insertError);
}
// ------------------------------------------------------------------
// Vérification IA d'une annonce avant publication (document partie 7).
// ------------------------------------------------------------------

export type ListingVerification = {
  status: "ok" | "needs_review";
  score: number;
  issues: string[];
  suggestions: { field: string; message: string; suggestedValue: string | null }[];
  reason: string;
};

export async function verifyListingDraft(draft: {
  title: string;
  description: string;
  category: string;
  location: string;
  price: number;
}): Promise<ListingVerification> {
  if (!supabase) {
    throw new Error("L'IA doit d'abord être connectée à Supabase. Consultez GUIDE_INSTALLATION.md.");
  }

  const { data, error } = await supabase.functions.invoke("ai-assistant", {
    body: { mode: "verify_listing", draft },
  });

  if (error) throw new Error(error.message || "Impossible de joindre l'assistant.");
  if (data?.error) throw new Error(String(data.error));
  if (!data?.verification) throw new Error("Réponse IA invalide.");
  return data.verification as ListingVerification;
}

// ------------------------------------------------------------------
// Recherche acheteur en langage naturel (document partie 9).
// Ne renvoie que des CRITÈRES — jamais de produit inventé. C'est le code
// existant (fetchPublicListings + filtres query/category/location) qui
// interroge ensuite les vraies données.
// ------------------------------------------------------------------

export type SearchCriteria = {
  category: string | null;
  location: string | null;
  maxPrice: number | null;
  keywords: string[];
};

export async function extractSearchCriteria(query: string): Promise<SearchCriteria> {
  if (!supabase) throw new Error("Supabase non configuré.");

  const { data, error } = await supabase.functions.invoke("ai-assistant", {
    body: { mode: "buyer_search", query },
  });

  if (error) throw new Error(error.message || "Impossible de joindre l'assistant.");
  if (data?.error) throw new Error(String(data.error));
  if (!data?.criteria) throw new Error("Réponse IA invalide.");
  return data.criteria as SearchCriteria;
}

// ------------------------------------------------------------------
// Modération IA des signalements (5e IA). AVIS UNIQUEMENT : l'équipe de
// modération garde la décision finale (aucun masque/suppression automatique).
// Réservé aux rôles support / modération / administration (vérifié côté serveur).
// ------------------------------------------------------------------

export type ModerationTriage = {
  severity: "low" | "medium" | "high";
  category: string;
  summary: string;
  suggested_action: "none" | "monitor" | "hide" | "delete";
  explanation: string;
  confidence: number;
  model: string | null;
};

export async function triageReportWithAi(input: {
  reason: string;
  details?: string | null;
  targetLabel?: string | null;
}): Promise<ModerationTriage> {
  if (!supabase) throw new Error("Supabase non configuré.");

  const { data, error } = await supabase.functions.invoke("ai-moderation", {
    body: { reason: input.reason, details: input.details ?? null, targetLabel: input.targetLabel ?? null },
  });

  if (error) throw new Error(error.message || "Impossible de joindre la modération IA.");
  if (data?.error) throw new Error(String(data.error));
  if (!data?.triage) throw new Error("Réponse IA invalide.");
  return data.triage as ModerationTriage;
}
