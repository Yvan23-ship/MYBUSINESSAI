import { isSupabaseConfigured, supabase } from "./supabase";

export type OpportunityType =
  | "investment"
  | "financing"
  | "commercial"
  | "transport"
  | "partnership"
  | "professional";

export type Opportunity = {
  id: string;
  type: OpportunityType;
  title: string;
  description: string;
  city: string | null;
  budgetAmount: number | null;
  currency: string;
  status: "published" | "hidden" | "closed";
  createdAt: string;
  authorId: string;
  authorName: string;
  authorVerified: boolean;
};

export const opportunityTypes: { value: OpportunityType | "all"; label: string; description: string }[] = [
  { value: "all", label: "Toutes", description: "Toutes les opportunités publiées par la communauté." },
  { value: "investment", label: "Investissement", description: "Projets qui cherchent des investisseurs ou un ticket d'entrée." },
  { value: "financing", label: "Financement", description: "Besoins de financement (stock, équipement, trésorerie)." },
  { value: "commercial", label: "Commercial", description: "Offres et demandes commerciales, ventes en gros, lots." },
  { value: "transport", label: "Transport & logistique", description: "Transport, livraison, groupage et entreposage." },
  { value: "partnership", label: "Partenariats", description: "Collaborations, co-entreprise, distribution." },
  { value: "professional", label: "Demandes pro", description: "Prestations, missions et savoir-faire recherchés." },
];

export const opportunityTypeLabel: Record<OpportunityType, string> = {
  investment: "Investissement",
  financing: "Financement",
  commercial: "Commercial",
  transport: "Transport & logistique",
  partnership: "Partenariat",
  professional: "Demande pro",
};

function requireSupabase() {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  return supabase;
}

export async function fetchOpportunities(type?: OpportunityType | "all"): Promise<Opportunity[]> {
  if (!isSupabaseConfigured) return [];
  let query = supabase!
    .from("opportunities")
    .select(`
      id, type, title, description, city, budget_amount, currency, status, created_at, author_id,
      author:profiles!opportunities_author_id_fkey ( display_name, is_verified )
    `)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(60);
  if (type && type !== "all") query = query.eq("type", type);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    id: row.id,
    type: row.type as OpportunityType,
    title: row.title,
    description: row.description,
    city: row.city ?? null,
    budgetAmount: row.budget_amount === null ? null : Number(row.budget_amount),
    currency: row.currency,
    status: row.status,
    createdAt: row.created_at,
    authorId: row.author_id,
    authorName: row.author?.display_name ?? "Membre Économia",
    authorVerified: Boolean(row.author?.is_verified),
  }));
}

export async function createOpportunity(input: {
  type: OpportunityType;
  title: string;
  description: string;
  city?: string;
  budgetAmount?: number | null;
}): Promise<void> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error("Vous devez être connecté pour publier une opportunité.");
  const title = input.title.trim();
  const description = input.description.trim();
  if (title.length < 4) throw new Error("Le titre doit contenir au moins 4 caractères.");
  if (description.length < 10) throw new Error("Décrivez l'opportunité en au moins 10 caractères.");
  const { error } = await client.from("opportunities").insert({
    author_id: authData.user.id,
    type: input.type,
    title,
    description,
    city: input.city?.trim() || null,
    budget_amount: input.budgetAmount && input.budgetAmount > 0 ? input.budgetAmount : null,
  });
  if (error) throw new Error(error.message);
}
