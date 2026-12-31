// =====================================================================
// ECONOMIA — Boost sponsorisé ("Pub Économia")
// Forfaits fixes sur fonds SIMULÉS (portefeuille Ecocash), débités côté
// serveur par l'edge function « wallet » (action « boost »).
// Lecture publique des IDs boostés via RPC (aucune donnée privée).
// =====================================================================
import { supabase } from "./supabase";

export type BoostPackageId = "boost_24h" | "boost_72h" | "boost_7d";

export const BOOST_PACKAGES: { id: BoostPackageId; label: string; amount: number; detail: string; tag?: string }[] = [
  { id: "boost_24h", label: "24 heures", amount: 1000, detail: "Un coup de projecteur pour un lancement ou une promo flash." },
  { id: "boost_72h", label: "3 jours", amount: 2500, detail: "Le meilleur équilibre coût / visibilité.", tag: "Le plus choisi" },
  { id: "boost_7d", label: "7 jours", amount: 5000, detail: "Vos acheteurs le voient partout pendant une semaine." },
];

export type BoostTargetType = "listing" | "educational_video";

export async function boostSponsoredTarget(input: { targetType: BoostTargetType; targetId: string; pkg: BoostPackageId }): Promise<{ balance: number; endsAt: string }> {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.functions.invoke("wallet", {
    body: { action: "boost", targetType: input.targetType, targetId: input.targetId, package: input.pkg },
  });
  if (error) {
    const message = (error as { context?: { body?: unknown }; message?: string })?.context?.body ?? error.message;
    let parsed: string | undefined;
    if (typeof message === "string") {
      try { parsed = (JSON.parse(message) as { error?: string }).error ?? message; } catch { parsed = message; }
    }
    throw new Error(parsed ?? "Le boost a échoué.");
  }
  if (data?.error) throw new Error(String(data.error));
  return { balance: Number(data.balance), endsAt: String(data.ends_at) };
}

/** IDs (uuid) des annonces/vidéos boostées en ce moment. Set vide si Supabase indisponible. */
export async function fetchActiveBoostIds(): Promise<Set<string>> {
  if (!supabase) return new Set();
  const { data, error } = await supabase.rpc("fetch_active_sponsored");
  if (error || !data) return new Set();
  try {
    const rows = Array.isArray(data) ? data : [];
    return new Set(rows.map((row: { targetId?: string }) => String(row.targetId ?? "")));
  } catch {
    return new Set();
  }
}
