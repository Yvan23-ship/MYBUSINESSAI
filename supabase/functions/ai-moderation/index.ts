// ECONOMIA — Modération IA (5e IA) : analyse automatique d'un signalement.
// NOTHING IS AUTO-ACTIONED : le modèle produit un avis (sévérité, catégorie,
// action suggérée, explication). L'administrateur/le support garde la décision.
// Auth : getUser sur le JWT de l'appelant + rôle admin/moderation/support en base.
// LLM : Gemini (gemini-2.5-flash-lite, clé GEMINI_API_KEY) → repli Groq (llama-3.3-70b-versatile)
// → repli déterministe local (heuristiques par mots-clés, jamais de panne totale).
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

const ALLOWED_ROLES = new Set(["admin", "super_admin", "moderation", "support"]);

const PROMPT_SCHEMA = `Règles de réponse : tu réponds UNIQUEMENT avec un objet JSON valide, sans markdown, avec EXACTEMENT ces clés :
{
  "severity": "low" | "medium" | "high",
  "category": "fraude" | "arnaque" | "illegal" | "haine" | "spam" | "hors_produit" | "desaccord_commercial" | "autre",
  "summary": string (1-2 phrases, en français, neutre),
  "suggested_action": "none" | "monitor" | "hide" | "delete",
  "explanation": string (2-3 phrases, en français, justifiant l'avis),
  "confidence": number entre 0 et 1
}`;

const buildPrompt = (input: { reason: string; details: string | null; targetLabel: string | null }) => `Tu es l'assistant de modération d'Économia, une marketplace locale camerounaise.
Analyse ce signalement déposé par un membre. Ne prends aucune décision à la place du modérateur : propose un avis.

Contenu signalé : ${input.targetLabel ?? "non renseigné"}
Motif déclaré : ${input.reason}
Détails du membre : ${input.details ?? "(aucun)"}

${PROMPT_SCHEMA}`;

async function callGemini(apiKey: string, prompt: string): Promise<string | null> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 400, responseMimeType: "application/json" },
      }),
    },
  );
  if (!response.ok) {
    console.error("gemini error", response.status, await response.text().catch(() => ""));
    return null;
  }
  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

async function callGroq(apiKey: string, prompt: string): Promise<string | null> {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      max_tokens: 400,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!response.ok) {
    console.error("groq error", response.status, await response.text().catch(() => ""));
    return null;
  }
  const data = await response.json();
  return data?.choices?.[0]?.message?.content ?? null;
}

// Repli déterministe : jamais de réponse vide, toujours explicable.
function heuristicTriage(reason: string, details: string | null) {
  const text = `${reason} ${details ?? ""}`.toLowerCase();
  const has = (words: string[]) => words.some((word) => text.includes(word));
  let severity: "low" | "medium" | "high" = "low";
  let category = "autre";
  let suggested: "none" | "monitor" | "hide" | "delete" = "monitor";
  if (has(["arnaque", "fraude", "escroc", "faux paiement", "never received"])) {
    severity = "high"; category = "arnaque"; suggested = "hide";
  } else if (has(["contrefaçon", "faux", "interdit", "drogue", "arme", "contrebande"])) {
    severity = "high"; category = "illegal"; suggested = "hide";
  } else if (has(["insulte", "haine", "menace", "violence"])) {
    severity = "medium"; category = "haine"; suggested = "monitor";
  } else if (has(["spam", "publicité", "arnaque"])) {
    severity = "low"; category = "spam"; suggested = "monitor";
  } else if (has(["prix", "désaccord", "livraison", "qualité"])) {
    severity = "low"; category = "desaccord_commercial"; suggested = "monitor";
  }
  return {
    severity,
    category,
    summary: "Analyse automatique indisponible — avis heuristique par mots-clés.",
    suggested_action: suggested,
    explanation: "Les services IA n'ont pas répondu ; ce signalement a été classé par mots-clés. Un examen humain est nécessaire.",
    confidence: 0.35,
    model: "economia-heuristics-v1",
  };
}

const parseTriage = (raw: string) => {
  try {
    const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim()) as Record<string, unknown>;
    const severity = ["low", "medium", "high"].includes(String(parsed.severity)) ? String(parsed.severity) : "medium";
    const action = ["none", "monitor", "hide", "delete"].includes(String(parsed.suggested_action)) ? String(parsed.suggested_action) : "monitor";
    return {
      severity,
      category: String(parsed.category ?? "autre"),
      summary: String(parsed.summary ?? "").slice(0, 400),
      suggested_action: action,
      explanation: String(parsed.explanation ?? "").slice(0, 800),
      confidence: Math.min(1, Math.max(0, Number(parsed.confidence ?? 0.5) || 0.5)),
      model: null as string | null,
    };
  } catch {
    return null;
  }
};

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

  // Réservé à la modération : support / modération / administration — journalisé côté appelant.
  const { data: profile } = await admin.from("profiles").select("role, is_suspended").eq("id", callerId).single();
  const role = String(profile?.role ?? "");
  if (!profile || profile.is_suspended || !ALLOWED_ROLES.has(role)) {
    return json({ error: "Réservé à l'équipe de modération." }, 403);
  }

  let payload: { reason?: unknown; details?: unknown; targetLabel?: unknown };
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Requête invalide." }, 400);
  }
  const reason = String(payload.reason ?? "").trim().slice(0, 300);
  const details = payload.details ? String(payload.details).trim().slice(0, 1500) : null;
  const targetLabel = payload.targetLabel ? String(payload.targetLabel).trim().slice(0, 300) : null;
  if (reason.length < 3) return json({ error: "Motif insuffisant." }, 400);

  const prompt = buildPrompt({ reason, details, targetLabel });

  let triage = null as ReturnType<typeof parseTriage>;
  let model = "gemini-2.5-flash-lite";
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  const groqKey = Deno.env.get("GROQ_API_KEY");

  if (geminiKey) {
    const raw = await callGemini(geminiKey, prompt).catch(() => null);
    triage = raw ? parseTriage(raw) : null;
  }
  if (!triage && groqKey) {
    model = "llama-3.3-70b-versatile";
    const raw = await callGroq(groqKey, prompt).catch(() => null);
    triage = raw ? parseTriage(raw) : null;
  }
  if (!triage) {
    const fallback = heuristicTriage(reason, details);
    return json({ triage: fallback });
  }
  triage.model = model;
  return json({ triage });
});
