import { isSupabaseConfigured, supabase } from "./supabase";
import { logAdminAction } from "./adminSecurity";
import { fetchAutoPublishListings } from "./settings";

const requireSupabase = () => {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  return supabase;
};

// Récupère en une requête les badges calculés et l'indice de confiance pour
// une liste de vendeurs (vue publique seller_badges + trust_scores publics).
async function fetchSellerTrust(ids: string[]): Promise<Map<string, { trustScore: number; badges: string[] }>> {
  const map = new Map<string, { trustScore: number; badges: string[] }>();
  if (!supabase || ids.length === 0) return map;
  const unique = [...new Set(ids)];
  const [badgesResult, scoresResult] = await Promise.all([
    supabase.from("seller_badges").select("profile_id, badges").in("profile_id", unique),
    supabase.from("trust_scores").select("profile_id, score").in("profile_id", unique),
  ]);
  const badgesById = new Map<string, string[]>();
  (badgesResult.data ?? []).forEach((row: Record<string, unknown>) => {
    badgesById.set(String(row.profile_id), Array.isArray(row.badges) ? row.badges as string[] : []);
  });
  const scoresById = new Map<string, number>();
  (scoresResult.data ?? []).forEach((row: Record<string, unknown>) => {
    scoresById.set(String(row.profile_id), Number(row.score));
  });
  unique.forEach((id) => {
    map.set(id, { trustScore: scoresById.get(id) ?? 50, badges: badgesById.get(id) ?? [] });
  });
  return map;
}

export type DatabaseListing = {
  id: string;
  title: string;
  category: string;
  price: number;
  priceUnit?: string;
  city: string;
  seller: string;
  sellerId?: string;
  rating: number;
  reviews: number;
  image: string;
  verified: boolean;
  description: string;
  availability: string;
  status?: string;
  trustScore?: number;
  badges?: string[];
  photos?: string[];
};

export type DatabaseEducationalVideo = {
  id: string;
  title: string;
  description: string;
  category: string;
  level: string;
  creator: string;
  videoUrl: string;
  thumbnailUrl?: string;
  duration: number;
  views: number;
  publishedAt: string;
  status?: string;
};

export type MemberProfile = {
  id: string;
  displayName: string;
  role: string;
  city?: string;
  isVerified: boolean;
  verificationStatus?: "pending" | "approved" | "rejected";
};

export type DoubleScanReason = { label: string; ok: boolean };
export type DoubleScanResult = {
  id?: string;
  score: number;
  verdict: "pass" | "review" | "fail";
  reasons: DoubleScanReason[];
};

export type VerificationRequest = {
  id: string;
  requesterId: string;
  displayName: string;
  role: string;
  city?: string;
  note: string;
  documentUrl?: string;
  documentUrl2?: string;
  aiScan?: DoubleScanResult | null;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
};

export type PlatformStats = {
  totalUsers: number;
  totalListings: number;
  categoryCounts: Record<string, number>;
};

/**
 * Statistiques réelles de la plateforme (jamais de chiffres inventés).
 * Utilisées sur la page d'accueil et le dashboard admin.
 */
export async function fetchPlatformStats(): Promise<PlatformStats> {
  if (!supabase) return { totalUsers: 0, totalListings: 0, categoryCounts: {} };

  const [{ count: totalUsers }, { count: totalListings }, { data: listingCategories }] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("listings").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("listings").select("category:categories(name)").eq("status", "published"),
  ]);

  const categoryCounts: Record<string, number> = {};
  (listingCategories ?? []).forEach((row: any) => {
    const name = row.category?.name;
    if (name) categoryCounts[name] = (categoryCounts[name] ?? 0) + 1;
  });

  return { totalUsers: totalUsers ?? 0, totalListings: totalListings ?? 0, categoryCounts };
}

export type Testimonial = {
  id: string;
  quote: string;
  reviewerName: string;
  meta: string;
  rating: number;
};

/**
 * Vrais avis récents à forte note, utilisés comme témoignages sur l'accueil.
 * Retourne un tableau vide si la plateforme n'a pas encore assez d'avis —
 * la section se masque simplement plutôt que d'inventer des témoignages.
 */
export async function fetchFeaturedTestimonials(): Promise<Testimonial[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("reviews")
    .select("id, rating, comment, created_at, reviewer:profiles!reviews_reviewer_id_fkey(display_name), listing:listings(title)")
    .eq("is_visible", true)
    .gte("rating", 4)
    .not("comment", "is", null)
    .order("created_at", { ascending: false })
    .limit(3);
  if (error || !data) return [];

  return data
    .filter((row: any) => row.comment && row.comment.length >= 15)
    .map((row: any) => ({
      id: row.id,
      quote: row.comment,
      reviewerName: row.reviewer?.display_name ?? "Utilisateur Économia",
      meta: row.listing?.title ?? "Achat vérifié",
      rating: Number(row.rating),
    }));
}

export type BusinessProfile = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sector: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  country: string | null;
  isVerified: boolean;
  isActive: boolean;
  createdAt: string;
};

/**
 * Récupère la page (businesses) de l'utilisateur connecté. Existe systématiquement
 * pour un compte authentifié depuis la migration 202608280004 (créée automatiquement
 * à l'inscription, backfillée pour les comptes déjà existants) — null seulement si
 * non connecté ou en cas d'erreur réseau, jamais parce que "pas encore créée".
 */
export async function fetchMyBusiness(): Promise<BusinessProfile | null> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) return null;

  const { data, error } = await client
    .from("businesses")
    .select("id, name, slug, description, sector, logo_url, cover_url, phone, email, city, country, is_verified, is_active, created_at")
    .eq("owner_id", authData.user.id)
    .maybeSingle();
  if (error || !data) return null;

  return {
    id: data.id, name: data.name, slug: data.slug, description: data.description, sector: data.sector,
    logoUrl: data.logo_url, coverUrl: data.cover_url, phone: data.phone, email: data.email,
    city: data.city, country: data.country, isVerified: data.is_verified, isActive: data.is_active,
    createdAt: data.created_at,
  };
}

export async function updateBusiness(businessId: string, input: Partial<{
  name: string; description: string; sector: string; phone: string; email: string; city: string; logoUrl: string; coverUrl: string;
}>): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name !== undefined) payload.name = input.name;
  if (input.description !== undefined) payload.description = input.description;
  if (input.sector !== undefined) payload.sector = input.sector;
  if (input.phone !== undefined) payload.phone = input.phone;
  if (input.email !== undefined) payload.email = input.email;
  if (input.city !== undefined) payload.city = input.city;
  if (input.logoUrl !== undefined) payload.logo_url = input.logoUrl;
  if (input.coverUrl !== undefined) payload.cover_url = input.coverUrl;

  const { error } = await client.from("businesses").update(payload).eq("id", businessId);
  if (error) throw error;
}

export type BusinessStats = {
  activeListings: number;
  completedOrders: number;
  pendingOrders: number;
  totalRevenue: number;
  averageRating: number;
  reviewsCount: number;
  viewsTotal: number;
  favoritesTotal: number;
};

/**
 * Statistiques réelles de l'activité du vendeur (rien d'inventé) — sert de
 * tableau de bord "digitalisation" pour l'espace entreprise.
 */
export async function fetchBusinessStats(): Promise<BusinessStats> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) return { activeListings: 0, completedOrders: 0, pendingOrders: 0, totalRevenue: 0, averageRating: 0, reviewsCount: 0, viewsTotal: 0, favoritesTotal: 0 };
  const sellerId = authData.user.id;

  const [{ count: activeListings }, { data: listingSums }, { data: orders }, { data: reviews }] = await Promise.all([
    client.from("listings").select("id", { count: "exact", head: true }).eq("seller_id", sellerId).eq("status", "published"),
    client.from("listings").select("view_count, favorite_count").eq("seller_id", sellerId),
    client.from("orders").select("status, total_amount, escrow_status").eq("seller_id", sellerId),
    client.from("reviews").select("rating").eq("reviewed_user_id", sellerId),
  ]);

  const completedOrders = (orders ?? []).filter((o: any) => o.escrow_status === "released" || o.escrow_status === "resolved").length;
  const pendingOrders = (orders ?? []).filter((o: any) => !["released", "resolved", "refunded"].includes(o.escrow_status)).length;
  const totalRevenue = (orders ?? [])
    .filter((o: any) => o.escrow_status === "released")
    .reduce((sum: number, o: any) => sum + Number(o.total_amount), 0);
  const ratings = (reviews ?? []).map((r: any) => Number(r.rating));
  const averageRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

  const viewsTotal = (listingSums ?? []).reduce((sum: number, row: any) => sum + Number(row.view_count ?? 0), 0);
  const favoritesTotal = (listingSums ?? []).reduce((sum: number, row: any) => sum + Number(row.favorite_count ?? 0), 0);

  return {
    activeListings: activeListings ?? 0,
    completedOrders,
    pendingOrders,
    totalRevenue,
    averageRating,
    reviewsCount: ratings.length,
    viewsTotal,
    favoritesTotal,
  };
}

// ------------------------------------------------------------------
// Publications d'entreprise (façon page Facebook Pro) : photos/vidéos,
// commentaires publics, logo et couverture personnalisables.
// ------------------------------------------------------------------

export async function updateBusinessImages(businessId: string, images: { logoUrl?: string; coverUrl?: string }): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (images.logoUrl) payload.logo_url = images.logoUrl;
  if (images.coverUrl) payload.cover_url = images.coverUrl;
  const { error } = await client.from("businesses").update(payload).eq("id", businessId);
  if (error) throw error;
}

export type BusinessPost = {
  id: string;
  content: string | null;
  mediaUrl: string | null;
  mediaType: "image" | "video" | null;
  createdAt: string;
  authorName: string;
  commentsCount: number;
};

export type BusinessPostComment = {
  id: string;
  content: string;
  createdAt: string;
  authorId: string;
  authorName: string;
};

export async function fetchBusinessPosts(businessId: string): Promise<BusinessPost[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("business_posts")
    .select("id, content, media_url, media_type, created_at, author:profiles!business_posts_author_id_fkey(display_name), comments:business_post_comments(count)")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  return (data ?? []).map((row: any) => ({
    id: row.id,
    content: row.content,
    mediaUrl: row.media_url,
    mediaType: row.media_type,
    createdAt: row.created_at,
    authorName: row.author?.display_name ?? "Entreprise",
    commentsCount: row.comments?.[0]?.count ?? 0,
  }));
}

export async function createBusinessPost(input: { businessId: string; content?: string; mediaUrl?: string; mediaType?: "image" | "video" }): Promise<void> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error("Vous devez être connecté.");
  if (!input.content && !input.mediaUrl) throw new Error("Ajoutez un texte ou un média avant de publier.");

  const { error } = await client.from("business_posts").insert({
    business_id: input.businessId,
    author_id: authData.user.id,
    content: input.content || null,
    media_url: input.mediaUrl || null,
    media_type: input.mediaType || null,
  });
  if (error) throw error;
}

export async function deleteBusinessPost(postId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from("business_posts").delete().eq("id", postId);
  if (error) throw error;
}

export async function fetchPostComments(postId: string): Promise<BusinessPostComment[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("business_post_comments")
    .select("id, content, created_at, author_id, author:profiles!business_post_comments_author_id_fkey(display_name)")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  if (error) throw error;

  return (data ?? []).map((row: any) => ({
    id: row.id, content: row.content, createdAt: row.created_at,
    authorId: row.author_id, authorName: row.author?.display_name ?? "Utilisateur Économia",
  }));
}

export async function addPostComment(postId: string, content: string): Promise<void> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error("Vous devez être connecté pour commenter.");
  const { error } = await client.from("business_post_comments").insert({ post_id: postId, author_id: authData.user.id, content });
  if (error) throw error;
}

/** Upload générique pour les logos/couvertures d'entreprise et les médias de publication. */
export async function uploadBusinessMedia(bucket: "businesses" | "business-posts", file: File): Promise<string> {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Vous devez être connecté.");
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${userData.user.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export type DirectoryBusiness = {
  ownerId: string;
  name: string;
  sector: string | null;
  city: string | null;
  logoUrl: string | null;
  isVerified: boolean;
  /** A publié au moins une annonce — sert à distinguer une page active d'une page vide. */
  hasListings: boolean;
};

/**
 * Annuaire public de toutes les pages actives (chaque compte en a une, voir
 * migration 202608280004) — permet de les découvrir sans passer par une annonce.
 */
export async function fetchBusinessDirectory(): Promise<DirectoryBusiness[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("businesses")
    .select("owner_id, name, sector, city, logo_url, is_verified")
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error || !data) return [];

  const ownerIds = data.map((row: any) => row.owner_id);
  const { data: listingRows } = await supabase
    .from("listings")
    .select("seller_id")
    .eq("status", "published")
    .in("seller_id", ownerIds);
  const sellersWithListings = new Set((listingRows ?? []).map((row: any) => row.seller_id));

  return data.map((row: any) => ({
    ownerId: row.owner_id, name: row.name, sector: row.sector, city: row.city,
    logoUrl: row.logo_url, isVerified: row.is_verified,
    hasListings: sellersWithListings.has(row.owner_id),
  }));
}

export async function fetchPublicListings(): Promise<DatabaseListing[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("listings")
    .select(`
      id, title, description, price, price_unit, city, availability_text, seller_id,
      seller:profiles!listings_seller_id_fkey(display_name, is_verified),
      category:categories(name),
      images:listing_images(public_url, sort_order),
      reviews(rating)
    `)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) throw error;

  const rows = (data ?? []) as Record<string, unknown>[];
  const trust = await fetchSellerTrust(rows.map((row) => String(row.seller_id)));

  return rows.map((row) => {
    const seller = row.seller as { display_name?: string; is_verified?: boolean } | null;
    const category = row.category as { name?: string } | null;
    const images = (row.images as { public_url: string; sort_order: number }[] | null) ?? [];
    const reviews = (row.reviews as { rating: number }[] | null) ?? [];
    const rating = reviews.length
      ? reviews.reduce((total, review) => total + Number(review.rating), 0) / reviews.length
      : 0;
    const sellerId = String(row.seller_id);
    const sellerTrust = trust.get(sellerId);

    return {
      id: String(row.id),
      title: String(row.title),
      category: category?.name ?? "Services",
      price: Number(row.price),
      priceUnit: row.price_unit ? String(row.price_unit) : undefined,
      city: row.city ? String(row.city) : "À distance",
      seller: seller?.display_name ?? "Vendeur Économia",
      sellerId,
      rating: Number(rating.toFixed(1)),
      reviews: reviews.length,
      image: images.sort((a, b) => a.sort_order - b.sort_order)[0]?.public_url ?? "",
      verified: Boolean(seller?.is_verified),
      description: String(row.description),
      availability: row.availability_text ? String(row.availability_text) : "Contactez le vendeur",
      trustScore: sellerTrust?.trustScore ?? 50,
      badges: sellerTrust?.badges ?? [],
    };
  });
}

export async function fetchPublicListingById(id: string): Promise<DatabaseListing | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("listings")
    .select(`
      id, title, description, price, price_unit, city, availability_text, seller_id,
      seller:profiles!listings_seller_id_fkey(display_name, is_verified),
      category:categories(name),
      images:listing_images(public_url, sort_order),
      reviews(rating)
    `)
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as Record<string, unknown>;
  const seller = row.seller as { display_name?: string; is_verified?: boolean } | null;
  const category = row.category as { name?: string } | null;
  const images = (row.images as { public_url: string; sort_order: number }[] | null) ?? [];
  const reviews = (row.reviews as { rating: number }[] | null) ?? [];
  const rating = reviews.length ? reviews.reduce((total, review) => total + Number(review.rating), 0) / reviews.length : 0;
  const sellerId = String(row.seller_id);
  const trust = await fetchSellerTrust([sellerId]);
  const sellerTrust = trust.get(sellerId);
  return {
    id: String(row.id), title: String(row.title), category: category?.name ?? "Services",
    price: Number(row.price), priceUnit: row.price_unit ? String(row.price_unit) : undefined,
    city: row.city ? String(row.city) : "À distance", seller: seller?.display_name ?? "Vendeur Économia",
    sellerId,
    rating: Number(rating.toFixed(1)), reviews: reviews.length,
    image: images.sort((a, b) => a.sort_order - b.sort_order)[0]?.public_url ?? "",
    photos: [...images].sort((a, b) => a.sort_order - b.sort_order).map((img) => img.public_url),
    verified: Boolean(seller?.is_verified), description: String(row.description),
    availability: row.availability_text ? String(row.availability_text) : "Contactez le vendeur",
    trustScore: sellerTrust?.trustScore ?? 50,
    badges: sellerTrust?.badges ?? [],
  };
}

export async function fetchAdminListings(): Promise<DatabaseListing[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("listings").select(`
    id, title, description, price, price_unit, city, availability_text, status,
    seller:profiles!listings_seller_id_fkey(display_name, is_verified),
    category:categories(name), images:listing_images(public_url, sort_order), reviews(rating)
  `).order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  return (data ?? []).map((row: Record<string, unknown>) => {
    const seller = row.seller as { display_name?: string; is_verified?: boolean } | null;
    const category = row.category as { name?: string } | null;
    const images = (row.images as { public_url: string; sort_order: number }[] | null) ?? [];
    const reviews = (row.reviews as { rating: number }[] | null) ?? [];
    const rating = reviews.length ? reviews.reduce((total, review) => total + Number(review.rating), 0) / reviews.length : 0;
    return {
      id: String(row.id), title: String(row.title), category: category?.name ?? "Services", price: Number(row.price),
      priceUnit: row.price_unit ? String(row.price_unit) : undefined, city: row.city ? String(row.city) : "À distance",
      seller: seller?.display_name ?? "Vendeur Économia", rating: Number(rating.toFixed(1)), reviews: reviews.length,
      image: images.sort((a, b) => a.sort_order - b.sort_order)[0]?.public_url ?? "",
      photos: [...images].sort((a, b) => a.sort_order - b.sort_order).map((img) => img.public_url),
      verified: Boolean(seller?.is_verified),
      description: String(row.description), availability: row.availability_text ? String(row.availability_text) : "Contactez le vendeur",
      status: String(row.status),
    };
  });
}

export async function signUpWithEmail(input: {
  email: string;
  password: string;
  displayName: string;
  role: string;
}) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  return supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { display_name: input.displayName, role: input.role } },
  });
}

export async function signInWithEmail(email: string, password: string) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signInAsAdmin(email: string, password: string) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const { data: isAdmin, error: roleError } = await supabase.rpc("is_admin");
  if (roleError || !isAdmin) {
    await supabase.auth.signOut();
    throw new Error("Ce compte ne possède pas le rôle administrateur.");
  }
  return data.user;
}

export async function getCurrentMember(): Promise<MemberProfile | null> {
  if (!supabase) return null;
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return null;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, display_name, role, city, is_verified")
    .eq("id", authData.user.id)
    .single();
  if (error) throw error;
  const { data: verification } = await supabase
    .from("verification_requests")
    .select("status")
    .eq("requester_id", authData.user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return {
    id: profile.id,
    displayName: profile.display_name,
    role: profile.role,
    city: profile.city ?? undefined,
    isVerified: profile.is_verified,
    verificationStatus: verification?.status,
  };
}

export async function signOutMember() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/** Upload d'une pièce justificative dans le bucket PRIVÉ verification-docs. Renvoie le chemin (pas une URL publique). */
export async function uploadVerificationDocument(file: File): Promise<string> {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Vous devez être connecté.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Le fichier dépasse 8 Mo.");
  const extension = file.name.split(".").pop()?.toLowerCase() || "pdf";
  const path = `${userData.user.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("verification-docs").upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw new Error(error.message || "Le document n'a pas pu être envoyé.");
  return path;
}

/** URL signée (5 min) pour consulter une pièce — propriétaire ou Modération (RLS storage). */
export async function getVerificationDocumentUrl(path: string): Promise<string> {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.storage.from("verification-docs").createSignedUrl(path, 300);
  if (error || !data?.signedUrl) throw new Error(error?.message || "Accès au document impossible.");
  return data.signedUrl;
}

/** Double Scan — Porte 1 (IA déterministe côté serveur). Renvoie le résultat du scan. */
export async function submitDoubleScan(note: string, documentUrl?: string, documentUrl2?: string): Promise<DoubleScanResult> {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.rpc("submit_double_scan", {
    p_note: note,
    p_document_url: documentUrl ?? null,
    p_document_url_2: documentUrl2 ?? null,
  });
  if (error) throw new Error(error.message || "Le Double Scan a échoué.");
  const scan = data as DoubleScanResult;
  return { ...scan, reasons: scan.reasons ?? [] };
}

/** Double Scan — Porte 2 (revue humaine Modération, journalisée). */
export async function reviewDoubleScan(id: string, approve: boolean, reason?: string) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.rpc("admin_double_scan_review", { p_request_id: id, p_approve: approve, p_reason: reason ?? null });
  if (error) throw new Error(error.message || "Revue refusée.");
}

export async function fetchVerificationRequests(): Promise<VerificationRequest[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("verification_requests")
    .select("id, requester_id, note, document_url, document_url_2, ai_scan, status, created_at, requester:profiles!verification_requests_requester_id_fkey(display_name, role, city)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row: Record<string, unknown>) => {
    const requester = row.requester as { display_name?: string; role?: string; city?: string } | null;
    const scan = row.ai_scan as DoubleScanResult | null | undefined;
    return {
      id: String(row.id), requesterId: String(row.requester_id), displayName: requester?.display_name ?? "Utilisateur",
      role: requester?.role ?? "buyer", city: requester?.city, note: String(row.note),
      documentUrl: row.document_url ? String(row.document_url) : undefined,
      documentUrl2: row.document_url_2 ? String(row.document_url_2) : undefined,
      aiScan: scan ?? null,
      status: String(row.status) as VerificationRequest["status"], createdAt: new Date(String(row.created_at)).toLocaleDateString("fr-FR"),
    };
  });
}

export async function createCertifiedUser(input: { email: string; password: string; displayName: string; role: string }) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.functions.invoke("admin-create-user", { body: input });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(String(data.error));
  return data.user as { id: string; email: string; displayName: string; role: string; isVerified: boolean };
}

export async function adminUpdateListingStatus(id: string, status: "published" | "hidden" | "rejected") {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.from("listings").update({ status, published_at: status === "published" ? new Date().toISOString() : null }).eq("id", id);
  if (error) throw error;
  await logAdminAction("listing_status_update", "listing", id, { status });
}

export async function adminDeleteListing(id: string) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.from("listings").delete().eq("id", id);
  if (error) throw error;
  await logAdminAction("listing_delete", "listing", id);
}

export async function createDatabaseListing(input: {
  title: string;
  category: string;
  price: number;
  city: string;
  description: string;
  availability?: string;
  imageUrl?: string;
  imageUrls?: string[];
}): Promise<{ id: string; isPublished: boolean }> {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Confirmez votre e-mail puis reconnectez-vous pour enregistrer l'offre dans la base.");

  // « Publication directe » (réglage admin) : visible immédiatement, sinon validation préalable.
  // Le réglage est lu en public (get_public_settings) — l'admin peut le basculer à tout moment.
  const autoPublish = await fetchAutoPublishListings().catch(() => false);
  const { data: category, error: categoryError } = await supabase
    .from("categories")
    .select("id")
    .eq("name", input.category)
    .single();
  if (categoryError) throw categoryError;

  const normalized = input.title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

  const { data: listing, error } = await supabase
    .from("listings")
    .insert({
      seller_id: userData.user.id,
      category_id: category.id,
      kind: input.category === "Services" ? "service" : "product",
      title: input.title,
      slug: `${normalized || "offre"}-${Date.now()}`,
      description: input.description,
      price: input.price,
      city: input.city,
      availability_text: input.availability,
      status: autoPublish ? "published" : "pending",
      published_at: autoPublish ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) throw error;

  const galleryUrls = (input.imageUrls?.length ? input.imageUrls : input.imageUrl ? [input.imageUrl] : [])
    .filter((url) => url && !url.startsWith("blob:") && /^https?:\/\//.test(url))
    .slice(0, 8);
  if (galleryUrls.length) {
    const { error: imageError } = await supabase.from("listing_images").insert(
      galleryUrls.map((url, index) => ({
        listing_id: listing.id,
        storage_path: url,
        public_url: url,
        alt_text: input.title,
        sort_order: index,
      })),
    );
    if (imageError) throw imageError;
  }

  return { id: listing.id as string, isPublished: autoPublish };
}

export async function fetchEducationalVideos(): Promise<DatabaseEducationalVideo[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("educational_videos")
    .select(`
      id, title, description, category, level, video_url, thumbnail_url,
      duration_seconds, view_count, published_at, created_at,
      creator:profiles!educational_videos_creator_id_fkey(display_name)
    `)
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(30);
  if (error) throw error;

  return (data ?? []).map((row: Record<string, unknown>) => {
    const creator = row.creator as { display_name?: string } | null;
    return {
      id: String(row.id),
      title: String(row.title),
      description: String(row.description),
      category: String(row.category),
      level: String(row.level),
      creator: creator?.display_name ?? "Créateur Économia",
      videoUrl: String(row.video_url),
      thumbnailUrl: row.thumbnail_url ? String(row.thumbnail_url) : undefined,
      duration: Number(row.duration_seconds || 0),
      views: Number(row.view_count || 0),
      publishedAt: row.published_at ? new Date(String(row.published_at)).toLocaleDateString("fr-FR") : "Récemment",
    };
  });
}

export async function fetchEducationalVideoById(id: string): Promise<DatabaseEducationalVideo | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("educational_videos")
    .select(`id, title, description, category, level, video_url, thumbnail_url, duration_seconds, view_count, published_at, created_at, creator:profiles!educational_videos_creator_id_fkey(display_name)`)
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as Record<string, unknown>;
  const creator = row.creator as { display_name?: string } | null;
  return {
    id: String(row.id), title: String(row.title), description: String(row.description),
    category: String(row.category), level: String(row.level), creator: creator?.display_name ?? "Créateur Économia",
    videoUrl: String(row.video_url), thumbnailUrl: row.thumbnail_url ? String(row.thumbnail_url) : undefined,
    duration: Number(row.duration_seconds || 0), views: Number(row.view_count || 0),
    publishedAt: row.published_at ? new Date(String(row.published_at)).toLocaleDateString("fr-FR") : "Récemment",
  };
}

export async function fetchAdminEducationalVideos(): Promise<DatabaseEducationalVideo[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("educational_videos").select(`
    id, title, description, category, level, video_url, thumbnail_url, duration_seconds, view_count, published_at, created_at, status,
    creator:profiles!educational_videos_creator_id_fkey(display_name)
  `).order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  return (data ?? []).map((row: Record<string, unknown>) => {
    const creator = row.creator as { display_name?: string } | null;
    return {
      id: String(row.id), title: String(row.title), description: String(row.description), category: String(row.category),
      level: String(row.level), creator: creator?.display_name ?? "Créateur Économia", videoUrl: String(row.video_url),
      thumbnailUrl: row.thumbnail_url ? String(row.thumbnail_url) : undefined, duration: Number(row.duration_seconds || 0),
      views: Number(row.view_count || 0), publishedAt: row.published_at ? new Date(String(row.published_at)).toLocaleDateString("fr-FR") : "Récemment",
      status: String(row.status),
    };
  });
}

export async function adminUpdateVideoStatus(id: string, status: "published" | "hidden" | "rejected") {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.from("educational_videos").update({ status, published_at: status === "published" ? new Date().toISOString() : null }).eq("id", id);
  if (error) throw error;
  await logAdminAction("video_status_update", "video", id, { status });
}

export async function adminDeleteVideo(id: string) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { error } = await supabase.from("educational_videos").delete().eq("id", id);
  if (error) throw error;
  await logAdminAction("video_delete", "video", id);
}

export async function createEducationalVideo(input: {
  title: string;
  description: string;
  category: string;
  level: string;
  videoUrl: string;
  storagePath: string;
  thumbnailUrl?: string;
  duration: number;
}) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Vous devez être connecté pour publier une vidéo.");
  const normalized = input.title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

  const { data, error } = await supabase
    .from("educational_videos")
    .insert({
      creator_id: userData.user.id,
      title: input.title,
      slug: `${normalized || "video"}-${Date.now()}`,
      description: input.description,
      category: input.category,
      level: input.level,
      video_url: input.videoUrl,
      storage_path: input.storagePath,
      thumbnail_url: input.thumbnailUrl,
      duration_seconds: Math.round(input.duration),
      status: "published",
      published_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function uploadPublicImage(bucket: "avatars" | "listings" | "stories", file: File) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Vous devez être connecté.");
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${userData.user.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false });
  if (error) throw error;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function uploadVideoFile(file: File) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  if (file.size > 50 * 1024 * 1024) throw new Error("La vidéo ne doit pas dépasser 50 Mo sur l'offre gratuite.");
  const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];
  if (!allowedTypes.includes(file.type)) throw new Error("Format non accepté. Utilisez MP4, WebM ou MOV.");
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Vous devez être connecté.");
  const extension = file.name.split(".").pop()?.toLowerCase() || "mp4";
  const path = `${userData.user.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("educational-videos")
    .upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
  if (error) throw error;
  return {
    path,
    publicUrl: supabase.storage.from("educational-videos").getPublicUrl(path).data.publicUrl,
  };
}

export { isSupabaseConfigured };
// Publication du feed communauté : une publication + la page entreprise qui l'a émise.
// Lecture publique (RLS : la page entreprise doit être active).
export type CommunityPost = BusinessPost & {
  businessId: string;
  businessName: string;
  businessSector: string | null;
  businessCity: string | null;
  businessLogoUrl: string | null;
  businessOwnerId: string;
  businessVerified: boolean;
};

export async function fetchRecentCommunityPosts(limit = 12): Promise<CommunityPost[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("business_posts")
    .select("id, content, media_url, media_type, created_at, business_id, author:profiles!business_posts_author_id_fkey(display_name), comments:business_post_comments(count), business:businesses!business_posts_business_id_fkey(owner_id, name, sector, city, logo_url, is_verified, is_active)")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;

  return (data ?? [])
    .map((row: any): CommunityPost | null => {
      const business = row.business;
      if (!business || business.is_active === false) return null;
      return {
        id: row.id,
        content: row.content,
        mediaUrl: row.media_url,
        mediaType: row.media_type,
        createdAt: row.created_at,
        authorName: row.author?.display_name ?? "Entreprise",
        commentsCount: row.comments?.[0]?.count ?? 0,
        businessId: row.business_id,
        businessName: business.name ?? "Entreprise",
        businessSector: business.sector ?? null,
        businessCity: business.city ?? null,
        businessLogoUrl: business.logo_url ?? null,
        businessOwnerId: business.owner_id,
        businessVerified: Boolean(business.is_verified),
      };
    })
    .filter((post): post is CommunityPost => post !== null);
}

// Incrémente le compteur de vues d'une vidéo (fonction SQL increment_video_view, SECURITY DEFINER).
// Appel fire-and-forget — un échec réseau ne doit jamais bloquer la lecture.
export async function incrementVideoView(videoId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc("increment_video_view", { p_video_id: videoId });
  if (error) throw error;
}
