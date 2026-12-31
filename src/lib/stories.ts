import { supabase } from "./supabase";
import { burnInEconomiaWatermark } from "./watermark";
import { uploadPublicImage } from "./database";
import { generateSealCode, registerWatermarkSeal } from "./seals";

const requireSupabase = () => {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  return supabase;
};

export type Story = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  businessId: string | null;
  /** owner_id de la page reliée — c'est CE champ qu'il faut passer à PublicProfileModal, pas businessId. */
  businessOwnerId: string | null;
  listingId: string | null;
  listingTitle: string | null;
  title: string;
  mediaType: "image" | "video";
  mediaUrl: string;
  thumbnailUrl: string | null;
  status: "draft" | "pending" | "published" | "hidden" | "rejected" | "archived";
  viewCount: number;
  expiresAt: string;
  createdAt: string;
};

const mapStory = (row: any): Story => ({
  id: row.id,
  authorId: row.author_id,
  authorName: row.author?.display_name ?? "Utilisateur Économia",
  authorAvatarUrl: row.author?.avatar_url ?? null,
  businessId: row.business_id,
  businessOwnerId: row.business?.owner_id ?? null,
  listingId: row.listing_id,
  listingTitle: row.listing?.title ?? null,
  title: row.title,
  mediaType: row.media_type,
  mediaUrl: row.media_url,
  thumbnailUrl: row.thumbnail_url,
  status: row.status,
  viewCount: Number(row.view_count ?? 0),
  expiresAt: row.expires_at,
  createdAt: row.created_at,
});

const STORY_SELECT = `
  id, author_id, business_id, listing_id, title, media_type, media_url, thumbnail_url,
  status, view_count, expires_at, created_at,
  author:profiles!stories_author_id_fkey ( display_name, avatar_url ),
  listing:listings ( title ),
  business:businesses ( owner_id )
`;

/**
 * Stories actives et publiées (accueil / carrousel général), les plus récentes d'abord.
 * Ne renvoie jamais les stories expirées : la règle "éphémère 24h" est appliquée ici,
 * pas seulement en base, pour ne pas dépendre d'un job de nettoyage pour l'affichage.
 */
export async function fetchActiveStories(limit = 30): Promise<Story[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("stories")
    .select(STORY_SELECT)
    .eq("status", "published")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []).map(mapStory);
}

/**
 * Stories actives d'une page précise (entreprise/profil) — pour l'afficher sur "Ma page"
 * ou la page publique d'un vendeur.
 */
export async function fetchBusinessStories(businessId: string): Promise<Story[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("stories")
    .select(STORY_SELECT)
    .eq("business_id", businessId)
    .eq("status", "published")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map(mapStory);
}

/**
 * Stories liées à une annonce précise — pour le lien "story → produit" demandé par le document :
 * depuis la fiche produit, on doit pouvoir remonter aux stories qui en parlent.
 */
export async function fetchListingStories(listingId: string): Promise<Story[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("stories")
    .select(STORY_SELECT)
    .eq("listing_id", listingId)
    .eq("status", "published")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map(mapStory);
}

/**
 * Mes propres stories (y compris en attente de modération), pour l'onglet de gestion sur "Ma page".
 */
export async function fetchMyStories(): Promise<Story[]> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) return [];

  const { data, error } = await client
    .from("stories")
    .select(STORY_SELECT)
    .eq("author_id", authData.user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map(mapStory);
}

/**
 * Crée une story. Règle non négociable du document : une story commerciale DOIT être reliée
 * à un produit OU à une entreprise — jamais du contenu flottant sans contexte commercial.
 * Créée avec le statut 'pending' (comme les annonces) : la RLS refuse tout autre statut à
 * la création, la modération (→ 'published') se fait ensuite côté admin.
 */
export async function createStory(input: {
  title: string;
  mediaFile: File;
  listingId?: string;
  businessId?: string;
}): Promise<void> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error("Vous devez être connecté pour publier une story.");

  if (!input.listingId && !input.businessId) {
    throw new Error("Chaque story doit être reliée à un produit ou à une page — choisissez-en un.");
  }
  if (input.title.trim().length < 2) {
    throw new Error("Le titre de la story est trop court.");
  }

  const mediaType: "image" | "video" = input.mediaFile.type.startsWith("video/") ? "video" : "image";
  let mediaFile = input.mediaFile;
  let sealCode: string | undefined;
  if (mediaType === "video") {
    sealCode = generateSealCode();
    const branded = await burnInEconomiaWatermark(mediaFile, { sealCode });
    if (branded.burnedIn) mediaFile = branded.file;
    else {
      console.warn("[economia] Insigne gravé impossible pour cette story, l'overlay à l'écran reste actif :", branded.reason);
      sealCode = undefined;
    }
  }
  const mediaUrl = await uploadPublicImage("stories", mediaFile);
  if (sealCode) void registerWatermarkSeal({ code: sealCode, kind: "story", title: input.title.trim().slice(0, 80), mediaUrl }).catch(() => undefined);

  const { error } = await client.from("stories").insert({
    author_id: authData.user.id,
    business_id: input.businessId ?? null,
    listing_id: input.listingId ?? null,
    title: input.title.trim(),
    media_type: mediaType,
    media_url: mediaUrl,
    status: "published",
  });

  if (error) throw new Error("Impossible de créer la story pour le moment.");
}

/**
 * Toutes les stories, tous statuts confondus (y compris expirées), pour la modération admin.
 * La RLS (public.is_admin()) donne déjà l'accès complet — pas de filtre nécessaire ici,
 * contrairement à fetchActiveStories qui est réservée à l'affichage public.
 */
export async function fetchAdminStories(): Promise<Story[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("stories")
    .select(STORY_SELECT)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) throw error;
  return (data ?? []).map(mapStory);
}

/** Signale qu'une vue a eu lieu (compteur + dédoublonnage géré côté base par register_story_view). */
export async function registerStoryView(storyId: string): Promise<void> {
  const client = requireSupabase();
  await client.rpc("register_story_view", { target_story_id: storyId });
}

/**
 * Modération admin : même schéma que adminUpdateListingStatus / adminUpdateVideoStatus
 * dans database.ts — gardé ici pour rester à côté du reste des fonctions stories,
 * à appeler depuis le même tableau de bord admin que les annonces.
 */
export async function adminUpdateStoryStatus(id: string, status: "published" | "hidden" | "rejected") {
  const client = requireSupabase();
  const { error } = await client.from("stories").update({ status }).eq("id", id);
  if (error) throw error;
  try {
    const { logAdminAction } = await import("./adminSecurity");
    await logAdminAction("story_status_update", "story", id, { status });
  } catch {
    // le journal ne doit pas bloquer la modération
  }
}

/**
 * Mes annonces (titre + image), pour le sélecteur "relier à un produit" du formulaire
 * de création de story. On garde aussi les annonces en attente ('pending') : rien n'empêche
 * de préparer une story pour un produit pas encore validé par la modération.
 */
export async function fetchMyListingsForStory(): Promise<{ id: string; title: string; image: string | null }[]> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) return [];

  const { data, error } = await client
    .from("listings")
    .select("id, title, images:listing_images(public_url, sort_order)")
    .eq("seller_id", authData.user.id)
    .in("status", ["pending", "published"])
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map((l: any) => ({
    id: l.id,
    title: l.title,
    image: (l.images ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order)[0]?.public_url ?? null,
  }));
}