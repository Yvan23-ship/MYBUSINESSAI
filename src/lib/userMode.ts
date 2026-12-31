import { isSupabaseConfigured, supabase } from "./supabase";
import { fetchWallet } from "./orders";

export type UserMode = "vendeur" | "acheteur" | "investisseur" | "transporteur";

export interface ModeMeta {
  id: UserMode;
  emoji: string;
  title: string;
  tagline: string;
  accent: string;
  ring: string;
}

export const USER_MODES: ModeMeta[] = [
  { id: "vendeur", emoji: "🌾", title: "Je produis / Je vends", tagline: "J'ai un champ, un atelier, des produits à écouler", accent: "bg-emerald-500/15 text-emerald-300", ring: "ring-emerald-400/50" },
  { id: "acheteur", emoji: "🛒", title: "J'achète", tagline: "Matières premières, produits ou services pour mon entreprise", accent: "bg-sky-500/15 text-sky-300", ring: "ring-sky-400/50" },
  { id: "investisseur", emoji: "💰", title: "J'ai de l'argent qui dort", tagline: "Je veux investir, prêter ou financer des projets locaux", accent: "bg-yellow-500/15 text-yellow-300", ring: "ring-yellow-400/50" },
  { id: "transporteur", emoji: "🚚", title: "Je transporte", tagline: "J'assure des livraisons et je gagne des revenus par course", accent: "bg-orange-500/15 text-orange-300", ring: "ring-orange-400/50" },
];

export const userModeLabel = (mode: UserMode | null): string =>
  mode ? USER_MODES.find((m) => m.id === mode)!.title.split(" / ")[0] : "Choisir mon mode";

const STORAGE_KEY = "economia-active-mode";

export async function fetchMyMode(): Promise<UserMode | null> {
  if (!supabase) return (localStorage.getItem(STORAGE_KEY) as UserMode | null) ?? null;
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return null;
  const { data, error } = await supabase.from("profiles").select("active_mode").eq("id", authData.user.id).maybeSingle();
  if (error) return (localStorage.getItem(STORAGE_KEY) as UserMode | null) ?? null;
  return (data?.active_mode as UserMode | null) ?? null;
}

export async function switchMode(mode: UserMode): Promise<void> {
  localStorage.setItem(STORAGE_KEY, mode);
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.rpc("set_active_mode", { p_mode: mode });
  if (error) throw new Error("Le mode n'a pas pu être enregistré. Réessayez.");
}

export interface PreservedSnapshot {
  walletBalance: number | null;
  currency: string;
  trustScore: number | null;
}

export async function fetchPreservedSnapshot(): Promise<PreservedSnapshot> {
  const [walletResult, trustResult] = await Promise.allSettled([
    fetchWallet(),
    (async () => {
      if (!supabase) return 50;
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) return null;
      const { data } = await supabase.from("trust_scores").select("score").eq("profile_id", authData.user.id).maybeSingle();
      return data ? Number(data.score) : 50;
    })(),
  ]);

  return {
    walletBalance: walletResult.status === "fulfilled" && walletResult.value ? walletResult.value.wallet.balance : null,
    currency: walletResult.status === "fulfilled" && walletResult.value ? walletResult.value.wallet.currency : "XAF",
    trustScore: trustResult.status === "fulfilled" ? trustResult.value : null,
  };
}
