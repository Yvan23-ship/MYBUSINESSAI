import { supabase } from "./supabase";

export type ReportTarget =
  | { kind: "listing"; id: string }
  | { kind: "story"; id: string }
  | { kind: "video"; id: string }
  | { kind: "user"; id: string };

/**
 * Dépose un signalement réel dans public.reports (RLS : reporter_id = auth.uid()).
 * Aucune donnée n'est fabriquée : si Supabase n'est pas configuré ou si le membre
 * n'est pas connecté, une erreur explicite est levée.
 */
export async function submitReport(input: {
  target: ReportTarget;
  reason: string;
  details?: string | null;
}): Promise<void> {
  if (!supabase) throw new Error("Supabase n'est pas configuré pour les signalements.");
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw new Error("Connectez-vous pour signaler ce contenu.");

  const reason = input.reason.trim().slice(0, 300);
  if (reason.length < 3) throw new Error("Motif insuffisant.");
  const details = input.details?.trim().slice(0, 1600) || null;

  const row: Record<string, string | null> = {
    reporter_id: authData.user.id,
    listing_id: null,
    story_id: null,
    video_id: null,
    reported_user_id: null,
    reason,
    details,
  };
  if (input.target.kind === "listing") row.listing_id = input.target.id;
  else if (input.target.kind === "story") row.story_id = input.target.id;
  else if (input.target.kind === "video") row.video_id = input.target.id;
  else row.reported_user_id = input.target.id;

  const { error } = await supabase.from("reports").insert(row);
  if (error) throw new Error(error.message || "Le signalement n'a pas pu être enregistré.");
}
