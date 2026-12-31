// =====================================================================
// ECONOMIA — Scellés de marque (vérification publique des vidéos)
// Chaque vidéo publiée reçoit un code unique ECO-XXXXXX gravé dans la
// vidéo elle-même (canvas). N'importe qui peut vérifier l'origine :
//    appel RPC public verify_watermark_seal(code) — aucun compte requis.
// =====================================================================
import { supabase } from "./supabase";

// Alphabet sans caractères ambigus (pas de 0/O, 1/I)
const SEAL_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateSealCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const byte of bytes) code += SEAL_ALPHABET[byte % SEAL_ALPHABET.length];
  return `ECO-${code}`;
}

export type SealKind = "educational_video" | "business_post" | "story";

/** Enregistre le scellé en base (best-effort : ne bloque jamais la publication). */
export async function registerWatermarkSeal(input: { code: string; kind: SealKind; title?: string; mediaUrl?: string }): Promise<void> {
  if (!supabase) return;
  const { data: userData } = await supabase.auth.getUser();
  const owner = userData.user;
  if (!owner) return;
  const { error } = await supabase.from("watermark_seals").insert({
    code: input.code,
    owner_id: owner.id,
    kind: input.kind,
    title: input.title?.slice(0, 280) ?? null,
    media_url: input.mediaUrl ?? null,
  });
  if (error) console.warn("[economia] Scellé non enregistré :", error.message);
}

export type SealVerification =
  | { found: true; code: string; kind: SealKind; title: string; mediaUrl?: string; publishedAt: string; creator: string; certified: boolean }
  | { found: false; code: string; reason?: string };

/** Vérification publique d'un scellé — aucune authentification requise. */
export async function verifyWatermarkSeal(rawCode: string): Promise<SealVerification> {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.rpc("verify_watermark_seal", { p_code: rawCode });
  if (error) throw new Error(error.message || "Vérification impossible pour le moment.");
  return data as SealVerification;
}
