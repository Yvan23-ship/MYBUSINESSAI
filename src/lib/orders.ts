import { supabase } from "./supabase";

export type DatabaseOrder = {
  id: string;
  orderNumber: string;
  buyerId: string;
  sellerId: string;
  listingId: string;
  listingTitle: string;
  otherPartyName: string;
  quantity: number;
  totalAmount: number;
  currency: string;
  status: string; // requested | confirmed | preparing | ready | completed | cancelled
  escrowStatus: string; // pending | escrowed | shipped | protection_period | disputed | resolved | released ...
  fundsFrozen: boolean;
  protectionPeriodEndsAt: string | null;
  createdAt: string;
  hasReview: boolean;
  /** Villes déclarées (annonce/profils) — utilisées uniquement pour la carte de suivi simulée. */
  listingCity: string | null;
  buyerCity: string | null;
  sellerCity: string | null;
};

const requireSupabase = () => {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  return supabase;
};

/**
 * Récupère les commandes de l'utilisateur connecté, en tant qu'acheteur ou vendeur.
 */
export async function fetchMyOrders(role: "buyer" | "seller"): Promise<DatabaseOrder[]> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) return [];

  const column = role === "buyer" ? "buyer_id" : "seller_id";
  const { data, error } = await client
    .from("orders")
    .select(`
      id, order_number, buyer_id, seller_id, listing_id, quantity, total_amount, currency,
      status, escrow_status, funds_frozen, protection_period_ends_at, created_at,
      listings ( title, city ),
      buyer:profiles!orders_buyer_id_fkey ( display_name, city ),
      seller:profiles!orders_seller_id_fkey ( display_name, city ),
      reviews ( id )
    `)
    .eq(column, authData.user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []).map((row: any) => ({
    id: row.id,
    orderNumber: row.order_number,
    buyerId: row.buyer_id,
    sellerId: row.seller_id,
    listingId: row.listing_id,
    listingTitle: row.listings?.title ?? "Produit",
    otherPartyName: role === "buyer" ? row.seller?.display_name ?? "Vendeur" : row.buyer?.display_name ?? "Acheteur",
    listingCity: row.listings?.city ?? null,
    buyerCity: row.buyer?.city ?? null,
    sellerCity: row.seller?.city ?? null,
    quantity: Number(row.quantity),
    totalAmount: Number(row.total_amount),
    currency: row.currency,
    status: row.status,
    escrowStatus: row.escrow_status,
    fundsFrozen: row.funds_frozen,
    protectionPeriodEndsAt: row.protection_period_ends_at,
    createdAt: row.created_at,
    hasReview: Array.isArray(row.reviews) && row.reviews.length > 0,
  }));
}

/**
 * Laisse un avis sur une commande terminée (l'acheteur note le vendeur).
 * La base refuse via RLS si la commande n'est pas au statut 'completed'
 * ou si un avis existe déjà pour cette commande (contrainte UNIQUE).
 */
export async function submitReview(input: { orderId: string; sellerId: string; listingId: string; rating: number; comment?: string }): Promise<void> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error("Vous devez être connecté.");
  if (input.rating < 1 || input.rating > 5) throw new Error("La note doit être comprise entre 1 et 5.");

  const { error } = await client.from("reviews").insert({
    order_id: input.orderId,
    reviewer_id: authData.user.id,
    reviewed_user_id: input.sellerId,
    listing_id: input.listingId,
    rating: input.rating,
    comment: input.comment?.trim() || null,
  });
  if (error) {
    if (error.code === "23505") throw new Error("Vous avez déjà laissé un avis pour cette commande.");
    throw new Error("Impossible d'enregistrer l'avis pour le moment (la commande doit être terminée).");
  }

  // Chaque avis vérifié fait légèrement progresser le Trust Score du vendeur.
  await client.from("trust_score_events").insert({
    profile_id: input.sellerId, event_type: "verified_review_received", weight: 0.5, related_order_id: input.orderId,
  });
}

/**
 * Crée une commande réelle (achat) pour une annonce donnée.
 * Ne déclenche PAS encore le séquestre — ça se fait ensuite via payOrder().
 */
export async function createOrder(input: {
  listingId: string;
  sellerId: string;
  unitPrice: number;
  quantity?: number;
  buyerNote?: string;
}): Promise<string> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error("Vous devez être connecté pour commander.");

  const quantity = input.quantity ?? 1;
  const { data, error } = await client
    .from("orders")
    .insert({
      buyer_id: authData.user.id,
      seller_id: input.sellerId,
      listing_id: input.listingId,
      quantity,
      unit_price: input.unitPrice,
      total_amount: input.unitPrice * quantity,
      buyer_note: input.buyerNote ?? null,
      status: "confirmed",
    })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

/**
 * Appelle la fonction Edge order-escrow avec l'action demandée.
 * Centralise l'authentification (JWT de la session en cours).
 */
async function callEscrowFunction(action: string, body: Record<string, unknown>) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke("order-escrow", {
    body: { action, ...body },
  });
  if (error) {
    // Le corps de l'erreur contient souvent le vrai message renvoyé par la fonction.
    const message = (error as any)?.context?.body ?? error.message;
    throw new Error(typeof message === "string" ? message : "Une erreur est survenue.");
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export const payOrder = (orderId: string) => callEscrowFunction("create_escrow", { order_id: orderId });

export const submitShipment = (orderId: string, shipment: {
  carrier?: string;
  trackingNumber?: string;
  shippingDate?: string;
  agency?: string;
  packagePhotoUrl?: string;
  description?: string;
  weightKg?: number;
}) =>
  callEscrowFunction("submit_shipment", {
    order_id: orderId,
    carrier: shipment.carrier,
    tracking_number: shipment.trackingNumber,
    shipping_date: shipment.shippingDate,
    agency: shipment.agency,
    package_photo_url: shipment.packagePhotoUrl,
    description: shipment.description,
    weight_kg: shipment.weightKg,
  });

export const revealDeliveryCode = (orderId: string): Promise<{ code: string }> =>
  callEscrowFunction("reveal_delivery_code", { order_id: orderId }) as Promise<{ code: string }>;

export const confirmDelivery = (orderId: string, code: string) =>
  callEscrowFunction("confirm_delivery", { order_id: orderId, code });

export const openDispute = (orderId: string, reason: string, description: string) =>
  callEscrowFunction("open_dispute", { order_id: orderId, reason, description });

export const resolveDispute = (
  disputeId: string,
  decisionType: string,
  reason: string,
  buyerRefundAmount: number,
  sellerReleaseAmount: number,
) =>
  callEscrowFunction("resolve_dispute", {
    dispute_id: disputeId,
    decision_type: decisionType,
    reason,
    buyer_refund_amount: buyerRefundAmount,
    seller_release_amount: sellerReleaseAmount,
  });

// ------------------------------------------------------------------
// Porte-monnaie Ecocash (simulé) : solde, dépôts, retraits.
// ------------------------------------------------------------------

export type WalletState = {
  balance: number;
  currency: string;
  updatedAt: string;
};

export type WalletTransaction = {
  id: string;
  type: "deposit" | "withdrawal" | "order_payment" | "order_refund" | "order_release";
  amount: number;
  relatedOrderId: string | null;
  isSimulated: boolean;
  createdAt: string;
};

async function callWalletFunction(action: string, body: Record<string, unknown> = {}) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke("wallet", { body: { action, ...body } });
  if (error) {
    const message = (error as any)?.context?.body ?? error.message;
    throw new Error(typeof message === "string" ? message : "Une erreur est survenue.");
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function fetchWallet(): Promise<{ wallet: WalletState; transactions: WalletTransaction[] } | null> {
  if (!supabase) return null;
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return null;

  const data = await callWalletFunction("get_balance");
  return {
    wallet: { balance: Number(data.wallet.balance), currency: data.wallet.currency, updatedAt: data.wallet.updated_at },
    transactions: (data.transactions ?? []).map((t: any) => ({
      id: t.id, type: t.type, amount: Number(t.amount), relatedOrderId: t.related_order_id,
      isSimulated: t.is_simulated, createdAt: t.created_at,
    })),
  };
}

export const depositToWallet = (amount: number): Promise<{ balance: number }> =>
  callWalletFunction("deposit", { amount }) as Promise<{ balance: number }>;

export const withdrawFromWallet = (amount: number): Promise<{ balance: number }> =>
  callWalletFunction("withdraw", { amount }) as Promise<{ balance: number }>;

export const walletTransactionLabel: Record<WalletTransaction["type"], string> = {
  deposit: "Dépôt",
  withdrawal: "Retrait",
  order_payment: "Paiement d'une commande",
  order_refund: "Remboursement (litige)",
  order_release: "Vente créditée",
};

// ------------------------------------------------------------------
// Profil public (façon Facebook) : infos publiques, boutique,
// Trust Score global (jamais le détail des litiges), catalogue, avis.
// ------------------------------------------------------------------

export type PublicProfile = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  city: string | null;
  country: string | null;
  isVerified: boolean;
  memberSince: string;
  lastSeenAt: string | null;
  trustScore: number;
  successfulTransactions: number;
  badges: string[];
  business: {
    id: string;
    name: string;
    description: string | null;
    sector: string | null;
    logoUrl: string | null;
    coverUrl: string | null;
    since: string;
  } | null;
  listings: { id: string; title: string; price: number; image: string | null }[];
  reviews: { id: string; rating: number; comment: string | null; reviewerName: string; createdAt: string }[];
  reviewsCount: number;
  averageRating: number;
};

export async function fetchPublicProfile(profileId: string): Promise<PublicProfile | null> {
  const client = requireSupabase();

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("id, display_name, avatar_url, bio, city, country, is_verified, created_at, last_seen_at, is_suspended")
    .eq("id", profileId)
    .maybeSingle();
  if (profileError || !profile || profile.is_suspended) return null;

  const [{ data: trust }, { data: badgesRow }, { data: business }, { data: listings }, { data: reviews }] = await Promise.all([
    client.from("trust_scores").select("score, successful_transactions").eq("profile_id", profileId).maybeSingle(),
    client.from("seller_badges").select("badges").eq("profile_id", profileId).maybeSingle(),
    client.from("businesses").select("id, name, description, sector, logo_url, cover_url, created_at").eq("owner_id", profileId).eq("is_active", true).maybeSingle(),
    client
      .from("listings")
      .select("id, title, price, images:listing_images(public_url, sort_order)")
      .eq("seller_id", profileId)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(24),
    client
      .from("reviews")
      .select("id, rating, comment, created_at, reviewer:profiles!reviews_reviewer_id_fkey(display_name)")
      .eq("reviewed_user_id", profileId)
      .eq("is_visible", true)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const reviewList = (reviews ?? []).map((r: any) => ({
    id: r.id, rating: Number(r.rating), comment: r.comment,
    reviewerName: r.reviewer?.display_name ?? "Utilisateur Économia", createdAt: r.created_at,
  }));
  const averageRating = reviewList.length ? reviewList.reduce((sum, r) => sum + r.rating, 0) / reviewList.length : 0;

  return {
    id: profile.id,
    displayName: profile.display_name,
    avatarUrl: profile.avatar_url,
    bio: profile.bio,
    city: profile.city,
    country: profile.country,
    isVerified: profile.is_verified,
    memberSince: profile.created_at,
    lastSeenAt: profile.last_seen_at,
    trustScore: trust ? Number(trust.score) : 50,
    successfulTransactions: trust ? Number(trust.successful_transactions ?? 0) : 0,
    badges: Array.isArray(badgesRow?.badges) ? (badgesRow!.badges as unknown as string[]) : [],
    business: business ? {
      id: business.id, name: business.name, description: business.description, sector: business.sector,
      logoUrl: business.logo_url, coverUrl: business.cover_url, since: business.created_at,
    } : null,
    listings: (listings ?? []).map((l: any) => ({
      id: l.id, title: l.title, price: Number(l.price),
      image: (l.images ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order)[0]?.public_url ?? null,
    })),
    reviews: reviewList,
    reviewsCount: reviewList.length,
    averageRating,
  };
}

/**
 * Libellés lisibles pour l'interface (statut séquestre → texte + couleur).
 */
export const escrowStatusLabel: Record<string, { label: string; tone: "neutral" | "warning" | "success" | "danger" }> = {
  pending: { label: "En attente de paiement", tone: "neutral" },
  escrowed: { label: "Paiement sécurisé", tone: "success" },
  seller_processing: { label: "Préparation par le vendeur", tone: "neutral" },
  shipped: { label: "Expédié — en attente de livraison", tone: "warning" },
  in_transit: { label: "En transit", tone: "warning" },
  delivery_pending_confirmation: { label: "Livraison à confirmer", tone: "warning" },
  delivered: { label: "Livré", tone: "success" },
  protection_period: { label: "Période de protection en cours", tone: "success" },
  release_pending: { label: "Libération des fonds en cours", tone: "neutral" },
  released: { label: "Fonds versés au vendeur", tone: "success" },
  disputed: { label: "Litige ouvert — fonds bloqués", tone: "danger" },
  under_review: { label: "Litige en cours d'examen", tone: "danger" },
  resolved: { label: "Litige résolu", tone: "neutral" },
  refunded: { label: "Remboursé", tone: "neutral" },
  partially_refunded: { label: "Remboursement partiel", tone: "neutral" },
};
// ------------------------------------------------------------------
// Paiement Mobile Money semi-manuel (pré-financement)
// L'argent ne transite PAS par la plateforme : l'acheteur paie hors app,
// le vendeur confirme avoir reçu, l'admin supervise. Aucune clé API.
// ------------------------------------------------------------------

export type ManualPayment = {
  id: string;
  orderId: string;
  reference: string;
  method: "mtn_momo" | "orange_money";
  amount: number;
  currency: string;
  status: "awaiting_payment" | "claimed_paid" | "seller_confirmed" | "rejected";
  senderName: string | null;
  senderPhone: string | null;
  buyerNote: string | null;
  rejectedReason: string | null;
  buyerClaimedAt: string | null;
  sellerConfirmedAt: string | null;
  adminValidatedAt: string | null;
  createdAt: string;
};

function mapManualPayment(row: any): ManualPayment {
  return {
    id: row.id,
    orderId: row.order_id,
    reference: row.reference,
    method: row.method,
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status,
    senderName: row.sender_name ?? null,
    senderPhone: row.sender_phone ?? null,
    buyerNote: row.buyer_note ?? null,
    rejectedReason: row.rejected_reason ?? null,
    buyerClaimedAt: row.buyer_claimed_at ?? null,
    sellerConfirmedAt: row.seller_confirmed_at ?? null,
    adminValidatedAt: row.admin_validated_at ?? null,
    createdAt: row.created_at,
  };
}

/** Crée le paiement MoMo semi-manuel pour une commande (référence ECON-… générée côté base). */
export async function createManualPayment(input: { orderId: string; method: ManualPayment["method"] }): Promise<ManualPayment> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error("Vous devez être connecté.");

  const { data: order, error: orderError } = await client
    .from("orders")
    .select("id, total_amount, currency")
    .eq("id", input.orderId)
    .single();
  if (orderError || !order) throw new Error("Commande introuvable.");

  const { data: reference, error: refError } = await client.rpc("generate_manual_payment_reference");
  if (refError) throw new Error("Impossible de générer la référence de paiement.");

  const { data, error } = await client
    .from("manual_payments")
    .insert({
      order_id: input.orderId,
      reference: String(reference),
      method: input.method,
      amount: order.total_amount,
      currency: order.currency,
    })
    .select()
    .single();
  if (error) {
    if (error.code === "23505") {
      // Paiement déjà créé pour cette commande : on le récupère.
      const { data: existing, error: fetchError } = await client.from("manual_payments").select().eq("order_id", input.orderId).single();
      if (fetchError) throw new Error(fetchError.message);
      return mapManualPayment(existing);
    }
    throw new Error(error.message);
  }
  return mapManualPayment(data);
}

/** Récupère les paiements MoMo liés à des commandes (affichage dans les panneaux). */
export async function fetchManualPayments(orderIds: string[]): Promise<Map<string, ManualPayment>> {
  const map = new Map<string, ManualPayment>();
  if (!supabase || orderIds.length === 0) return map;
  const { data, error } = await supabase.from("manual_payments").select().in("order_id", orderIds);
  if (error) throw error;
  (data ?? []).forEach((row: any) => map.set(row.order_id, mapManualPayment(row)));
  return map;
}

/** L'acheteur déclare avoir payé (après envoi MoMo hors app). */
export async function claimManualPayment(paymentId: string, input: { senderName?: string; senderPhone?: string; note?: string }): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from("manual_payments")
    .update({
      status: "claimed_paid",
      buyer_claimed_at: new Date().toISOString(),
      sender_name: input.senderName?.trim() || null,
      sender_phone: input.senderPhone?.trim() || null,
      buyer_note: input.note?.trim() || null,
    })
    .eq("id", paymentId)
    .in("status", ["awaiting_payment", "rejected"]);
  if (error) throw new Error("Impossible d'enregistrer votre déclaration de paiement.");
}

/** Le vendeur confirme l'encaissement (débloque la commande et l'avis). */
export async function confirmManualPayment(paymentId: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from("manual_payments")
    .update({ status: "seller_confirmed", seller_confirmed_at: new Date().toISOString() })
    .eq("id", paymentId)
    .eq("status", "claimed_paid");
  if (error) throw new Error("Impossible de confirmer la réception du paiement.");
}

/** Réglages plateforme (numéros MoMo…) — lecture publique, écriture admin. */
export async function fetchPlatformSettings(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data, error } = await supabase.from("platform_settings").select("key, value");
  if (error) throw error;
  const settings: Record<string, string> = {};
  (data ?? []).forEach((row: any) => { settings[row.key] = row.value; });
  return settings;
}

export async function savePlatformSettings(settings: Record<string, string>): Promise<void> {
  const client = requireSupabase();
  const rows = Object.entries(settings).map(([key, value]) => ({ key, value: value.trim(), updated_at: new Date().toISOString() }));
  const { error } = await client.from("platform_settings").upsert(rows, { onConflict: "key" });
  if (error) throw new Error("Enregistrement impossible (réservé à l'administration).");
}

// ---------- Supervision admin ----------

export type AdminManualPayment = ManualPayment & {
  orderNumber: string;
  buyerName: string;
  sellerName: string;
  listingTitle: string;
};

export async function fetchAdminPayments(): Promise<AdminManualPayment[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("manual_payments")
    .select(`
      *,
      orders (
        order_number,
        listings ( title ),
        buyer:profiles!orders_buyer_id_fkey ( display_name ),
        seller:profiles!orders_seller_id_fkey ( display_name )
      )
    `)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw error;
  return (data ?? []).map((row: any) => {
    const order = row.orders ?? {};
    return {
      ...mapManualPayment(row),
      orderNumber: order.order_number ?? "—",
      listingTitle: order.listings?.title ?? "Commande",
      buyerName: order.buyer?.display_name ?? "Acheteur",
      sellerName: order.seller?.display_name ?? "Vendeur",
    };
  });
}

export async function adminValidatePayment(paymentId: string): Promise<void> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  const { error } = await client
    .from("manual_payments")
    .update({ admin_validated_at: new Date().toISOString(), admin_validated_by: authData.user?.id ?? null })
    .eq("id", paymentId);
  if (error) throw new Error("Validation impossible.");
}

export async function adminRejectPayment(paymentId: string, reason: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from("manual_payments")
    .update({ status: "rejected", rejected_reason: reason.trim() || "Rejeté par l'administration" })
    .eq("id", paymentId)
    .neq("status", "seller_confirmed");
  if (error) throw new Error("Rejet impossible.");
}

export const manualPaymentStatusLabel: Record<ManualPayment["status"], { label: string; className: string }> = {
  awaiting_payment: { label: "En attente de paiement", className: "bg-amber-50 text-amber-800 border-amber-200" },
  claimed_paid: { label: "Paiement déclaré — à vérifier", className: "bg-sky-50 text-sky-800 border-sky-200" },
  seller_confirmed: { label: "Paiement confirmé", className: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  rejected: { label: "Rejeté", className: "bg-rose-50 text-rose-800 border-rose-200" },
};
