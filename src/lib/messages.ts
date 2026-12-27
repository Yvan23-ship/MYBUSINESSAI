import { supabase } from "./supabase";

const requireSupabase = () => {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  return supabase;
};

export type ConversationSummary = {
  id: string;
  peerId: string;
  peerName: string;
  peerAvatarUrl: string | null;
  listingId: string | null;
  listingTitle: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
};

export type MessageRow = {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
};

/**
 * Retrouve (ou crée) la conversation liée à une annonce publiée pour l'utilisateur
 * connecté et le vendeur. Délègue à la fonction SQL start_conversation, qui vérifie
 * l'authentification et l'annonce côté base (RLS).
 */
export async function startConversationForListing(listingId: string): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.rpc("start_conversation", { target_listing_id: listingId });
  if (error) throw new Error(error.message || "Impossible de démarrer la conversation.");
  return data as string;
}

/**
 * Liste les conversations de l'utilisateur connecté, triées par activité récente,
 * avec le dernier message et le nombre de messages non lus par fil.
 */
export async function fetchConversations(): Promise<ConversationSummary[]> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  const currentUserId = authData.user?.id;
  if (!currentUserId) return [];

  const { data: memberships, error: membershipError } = await client
    .from("conversation_members")
    .select("conversation_id, last_read_at")
    .eq("user_id", currentUserId);
  if (membershipError) throw membershipError;
  if (!memberships?.length) return [];

  const conversationIds = memberships.map((m) => m.conversation_id);
  const lastReadByConv = new Map(memberships.map((m) => [m.conversation_id, m.last_read_at as string | null]));

  const [{ data: conversations, error: convError }, { data: members, error: membersError }, { data: recentMessages, error: messagesError }] =
    await Promise.all([
      client
        .from("conversations")
        .select("id, listing_id, updated_at, listings(title)")
        .in("id", conversationIds)
        .order("updated_at", { ascending: false }),
      client
        .from("conversation_members")
        .select("conversation_id, user_id, profile:profiles!conversation_members_user_id_fkey(id, display_name, avatar_url)")
        .in("conversation_id", conversationIds),
      client
        .from("messages")
        .select("conversation_id, sender_id, body, created_at")
        .in("conversation_id", conversationIds)
        .order("created_at", { ascending: false }),
    ]);
  if (convError) throw convError;
  if (membersError) throw membersError;
  if (messagesError) throw messagesError;

  const peerByConv = new Map<string, { id: string; display_name: string; avatar_url: string | null }>();
  for (const row of members ?? []) {
    if (row.user_id === currentUserId) continue;
    const profile = row.profile as any;
    if (profile) peerByConv.set(row.conversation_id, profile);
  }

  const lastMessageByConv = new Map<string, { body: string; created_at: string }>();
  const unreadCountByConv = new Map<string, number>();
  for (const row of recentMessages ?? []) {
    if (!lastMessageByConv.has(row.conversation_id)) {
      lastMessageByConv.set(row.conversation_id, { body: row.body, created_at: row.created_at });
    }
    const lastReadAt = lastReadByConv.get(row.conversation_id);
    const isUnread = row.sender_id !== currentUserId && (!lastReadAt || new Date(row.created_at) > new Date(lastReadAt));
    if (isUnread) unreadCountByConv.set(row.conversation_id, (unreadCountByConv.get(row.conversation_id) ?? 0) + 1);
  }

  const summaries: ConversationSummary[] = (conversations ?? []).map((conv: any) => {
    const peer = peerByConv.get(conv.id);
    const lastMessage = lastMessageByConv.get(conv.id);
    return {
      id: conv.id,
      peerId: peer?.id ?? "",
      peerName: peer?.display_name ?? "Utilisateur Économia",
      peerAvatarUrl: peer?.avatar_url ?? null,
      listingId: conv.listing_id,
      listingTitle: conv.listings?.title ?? null,
      lastMessage: lastMessage?.body ?? null,
      lastMessageAt: lastMessage?.created_at ?? (conv.updated_at as string),
      unreadCount: unreadCountByConv.get(conv.id) ?? 0,
    };
  });

  // Filet de sécurité pour les fils dupliqués créés avant le correctif de start_conversation
  // (une conversation par annonce au lieu d'une par personne) : on ne garde que le fil le
  // plus récent par correspondant, en additionnant les non-lus pour n'en perdre aucun.
  const byPeer = new Map<string, ConversationSummary>();
  for (const summary of summaries) {
    const key = summary.peerId || summary.id;
    const existing = byPeer.get(key);
    if (!existing) { byPeer.set(key, summary); continue; }
    const isNewer = new Date(summary.lastMessageAt ?? 0) > new Date(existing.lastMessageAt ?? 0);
    const merged = isNewer ? summary : existing;
    merged.unreadCount = existing.unreadCount + summary.unreadCount;
    byPeer.set(key, merged);
  }

  return [...byPeer.values()].sort((a, b) => new Date(b.lastMessageAt ?? 0).getTime() - new Date(a.lastMessageAt ?? 0).getTime());
}

export async function fetchMessages(conversationId: string): Promise<MessageRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("messages")
    .select("id, conversation_id, sender_id, body, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id, conversationId: row.conversation_id, senderId: row.sender_id, body: row.body, createdAt: row.created_at,
  }));
}

export async function sendMessageToConversation(conversationId: string, body: string): Promise<void> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error("Vous devez être connecté pour envoyer un message.");
  const trimmed = body.trim();
  if (!trimmed) return;

  const { error } = await client.from("messages").insert({
    conversation_id: conversationId,
    sender_id: authData.user.id,
    body: trimmed,
  });
  if (error) throw error;
}

/** Marque le fil comme lu jusqu'à maintenant pour l'utilisateur connecté. */
export async function markConversationRead(conversationId: string): Promise<void> {
  const client = requireSupabase();
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) return;
  await client
    .from("conversation_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("user_id", authData.user.id);
}
