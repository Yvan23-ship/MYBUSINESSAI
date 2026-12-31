// =====================================================================
// ECONOMIA — Réglages plateforme (ex. « Publication directe »)
// Table platform_settings (lecture publique limitée par RLS/pré-existante,
// écriture admin). Bascule administrée par RPC security definer + audit.
// =====================================================================
import { supabase } from "./supabase";

/** Lecture publique du réglage « Publication directe des annonces » (clé non sensible). */
export async function fetchAutoPublishListings(): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { data, error } = await supabase.rpc("get_public_settings");
    if (error || !data) return false;
    const settings = data as Record<string, unknown>;
    const value = settings.auto_publish_listings;
    return value === true || value === "true";
  } catch {
    return false;
  }
}

/** Bascule admin (réservée is_admin()) — journalisée dans admin_audit_log. */
export async function adminSetAutoPublishListings(enabled: boolean): Promise<boolean> {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.rpc("admin_set_platform_setting", {
    p_key: "auto_publish_listings",
    p_value: enabled,
  });
  if (error) {
    const message = (error as { message?: string })?.message ?? "Réservé à l'administration.";
    throw new Error(message.includes("Réservé") ? "Réservé aux administrateurs." : message);
  }
  if (data && typeof data === "object" && "error" in data) throw new Error(String((data as { error?: unknown }).error));
  return enabled;
}
