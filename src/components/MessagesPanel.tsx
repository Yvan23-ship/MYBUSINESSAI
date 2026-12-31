import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, Send } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import {
  startConversationForListing,
  fetchConversations,
  fetchMessages,
  sendMessageToConversation,
  markConversationRead,
  type ConversationSummary,
  type MessageRow,
} from "../lib/messages";
import { ModalShell } from "./ModalShell";

// Format court pour la liste des conversations (« Aujourd'hui 14:32 », « Hier », « 12 mars »).
const formatListTimestamp = (iso: string | null) => {
  if (!iso) return "";
  const date = new Date(iso);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay) return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === yesterday.toDateString()) return "Hier";
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};

// Panneau de messagerie partagé : utilisé tel quel par la page /messages et par la
// modale (variant="modal"). Conserve la logique Supabase (table messages + canal
// temps réel « messages:{conversationId} » + marquage « lu ») à l'identique.
export function MessagesPanel({
  variant,
  initialListingId,
  initialSellerName,
  onSent,
  onClose,
}: {
  variant: "modal" | "page";
  initialListingId?: string;
  initialSellerName?: string;
  onSent: () => void;
  /** Requis en variant="modal" (bouton fermer). Ignoré en variant="page". */
  onClose?: () => void;
}) {
  // Sans Supabase configuré (mode démo), on garde un fil local factice.
  const [demoSeller] = useState(initialSellerName || "Ferme Mboa Vert");
  const [demoMessages, setDemoMessages] = useState<string[]>([]);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [thread, setThread] = useState<MessageRow[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [sending, setSending] = useState(false);
  // Vue mobile : la liste et le fil occupent tout l'écran tour à tour (comme une vraie app).
  const [mobileView, setMobileView] = useState<"list" | "thread">(initialListingId ? "thread" : "list");

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let cancelled = false;
    (async () => {
      const { data: authData } = await supabase.auth.getUser();
      if (cancelled) return;
      setCurrentUserId(authData.user?.id ?? null);
      if (!authData.user) { setLoading(false); return; }

      let targetId: string | null = null;
      if (initialListingId) {
        try {
          targetId = await startConversationForListing(initialListingId);
        } catch (error) {
          console.error("Impossible de démarrer la conversation :", error);
        }
      }

      try {
        const list = await fetchConversations();
        if (cancelled) return;
        setConversations(list);
        setActiveId(targetId || list[0]?.id || null);
      } catch (error) {
        console.error("Erreur chargement des conversations :", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [initialListingId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !activeId) { setThread([]); return; }
    let cancelled = false;
    void fetchMessages(activeId).then((rows) => { if (!cancelled) setThread(rows); });
    void markConversationRead(activeId).then(() => {
      setConversations((current) => current.map((c) => (c.id === activeId ? { ...c, unreadCount: 0 } : c)));
    });

    const channel = supabase
      .channel(`messages:${activeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${activeId}` },
        (payload) => {
          const row = payload.new as { id: string; conversation_id: string; sender_id: string; body: string; created_at: string };
          setThread((current) => (current.some((m) => m.id === row.id) ? current : [
            ...current,
            { id: row.id, conversationId: row.conversation_id, senderId: row.sender_id, body: row.body, createdAt: row.created_at },
          ]));
        },
      )
      .subscribe();

    return () => { cancelled = true; void supabase?.removeChannel(channel); };
  }, [activeId]);

  const activeConversation = conversations.find((c) => c.id === activeId);

  const openConversation = (id: string) => {
    setActiveId(id);
    setMobileView("thread");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = String(data.get("message") || "").trim();
    if (!body) return;
    event.currentTarget.reset();

    if (!isSupabaseConfigured) {
      setDemoMessages((current) => [...current, body]);
      onSent();
      return;
    }
    if (!activeId || sending) return;
    setSending(true);
    try {
      await sendMessageToConversation(activeId, body);
      onSent();
    } catch (error) {
      console.error("Erreur envoi message :", error);
    } finally {
      setSending(false);
    }
  };

  // ---- Corps du panneau (identique quelle que soit la coque) -------------

  // Mode démonstration (Supabase non configuré)
  if (!isSupabaseConfigured) {
    const demoBody = (
      <div className="grid h-full min-h-0 md:grid-cols-[250px_1fr] lg:grid-cols-[280px_1fr]">
        <aside className="hidden border-r border-stone-200 p-6 md:block">
          <h2 className="font-display text-2xl font-semibold text-emerald-950">Messages</h2>
          <div className="mt-7 space-y-2">
            <div className="flex w-full items-center gap-3 rounded-xl bg-emerald-100 p-3 text-left">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-300">
                {demoSeller.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-stone-800">{demoSeller}</span>
                <span className="block truncate text-xs text-stone-500">Mode démonstration (hors ligne)</span>
              </span>
            </div>
          </div>
        </aside>
        <div className="flex min-h-0 flex-col p-4 sm:p-6 lg:p-8">
          <div className="flex items-center gap-3 border-b border-stone-200 pb-5">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-300">
              {demoSeller.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <h3 className="font-bold text-stone-900">{demoSeller}</h3>
              <p className="flex items-center gap-1 text-xs text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Répond généralement en 1 h
              </p>
            </div>
          </div>
          <div className="no-scrollbar flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-y-auto py-5 sm:py-6">
            <div className="max-w-[82%] self-start rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-sm leading-6 text-stone-700 shadow-sm">
              Bonjour, merci pour votre intérêt. Comment pouvons-nous vous aider ?
            </div>
            {demoMessages.map((message, index) => (
              <motion.div
                key={`${message}-${index}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="max-w-[82%] self-end rounded-2xl rounded-br-sm bg-emerald-900 px-4 py-3 text-sm leading-6 text-white"
              >
                {message}
              </motion.div>
            ))}
          </div>
          <form onSubmit={submit} className="flex gap-2 rounded-2xl border border-stone-200 bg-white p-2">
            <input
              name="message"
              autoFocus
              placeholder="Écrivez votre message..."
              className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
            />
            <button
              className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-950 text-white transition hover:bg-emerald-800"
              aria-label="Envoyer"
            >
              <Send size={17} />
            </button>
          </form>
        </div>
      </div>
    );
    return variant === "modal"
      ? <ModalShell onClose={onClose!} label="Messagerie Économia" wide>{demoBody}</ModalShell>
      : demoBody;
  }

  if (loading) {
    const body = <div className="grid h-full min-h-[400px] place-items-center text-sm text-stone-500">Chargement des messages…</div>;
    return variant === "modal"
      ? <ModalShell onClose={onClose!} label="Messagerie Économia" wide>{body}</ModalShell>
      : body;
  }

  if (!currentUserId) {
    const body = (
      <div className="grid h-full min-h-[400px] place-items-center px-6 text-center text-sm leading-6 text-stone-500">
        Connectez-vous pour accéder à vos messages.
      </div>
    );
    return variant === "modal"
      ? <ModalShell onClose={onClose!} label="Messagerie Économia" wide>{body}</ModalShell>
      : body;
  }

  // Vue principale : liste des conversations + fil actif.
  const totalUnread = conversations.reduce((sum, conv) => sum + conv.unreadCount, 0);

  const mainBody = (
    <div className="flex h-full min-h-0 flex-col">
      {/* Liste des conversations */}
      <aside className={`${mobileView === "list" ? "flex" : "hidden"} min-h-0 flex-1 flex-col overflow-hidden md:flex md:flex-none md:w-[250px] md:border-r md:border-stone-200 lg:w-[300px]`}>
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 className="font-display text-xl font-semibold text-emerald-950">Messages</h2>
          {totalUnread > 0 && (
            <span className="rounded-full bg-emerald-950 px-2.5 py-1 text-[10px] font-black text-lime-300">
              {totalUnread} non lu{totalUnread > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className="no-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          {conversations.length === 0 && (
            <p className="px-2 py-6 text-sm leading-6 text-stone-500">Aucune conversation pour l'instant. Contactez un vendeur depuis une offre pour démarrer un échange.</p>
          )}
          {conversations.map((conv) => (
            <button
              key={conv.id}
              onClick={() => openConversation(conv.id)}
              className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                activeId === conv.id ? "bg-emerald-100" : "hover:bg-stone-100"
              }`}
            >
              {conv.peerAvatarUrl ? (
                <img src={conv.peerAvatarUrl} alt={conv.peerName} className="h-11 w-11 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-300">
                  {conv.peerName.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-bold text-stone-800">{conv.peerName}</span>
                  <span className="shrink-0 text-[10px] font-semibold text-stone-400">{formatListTimestamp(conv.lastMessageAt)}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-stone-500">
                  {conv.lastMessage || (conv.listingTitle ? `À propos de ${conv.listingTitle}` : "Nouvelle discussion")}
                </span>
              </span>
              {conv.unreadCount > 0 && (
                <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-emerald-900 px-1.5 text-[10px] font-bold text-white">
                  {conv.unreadCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </aside>

      {/* Fil de discussion */}
      <div className={`${mobileView === "thread" ? "flex" : "hidden"} min-h-0 flex-1 flex-col md:flex`}>
        {!activeConversation ? (
          <div className="grid flex-1 place-items-center px-6 text-center text-sm leading-6 text-stone-500">
            Sélectionnez une conversation pour l'afficher.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3.5 sm:px-6">
              <button
                onClick={() => setMobileView("list")}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-stone-600 transition hover:bg-stone-100 md:hidden"
                aria-label="Retour à la liste des conversations"
              >
                <ChevronLeft size={22} />
              </button>
              {activeConversation.peerAvatarUrl ? (
                <img src={activeConversation.peerAvatarUrl} alt={activeConversation.peerName} className="h-11 w-11 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-300">
                  {activeConversation.peerName.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <h3 className="truncate font-bold text-stone-900">{activeConversation.peerName}</h3>
                {activeConversation.listingTitle && (
                  <p className="truncate text-xs text-stone-500">À propos de {activeConversation.listingTitle}</p>
                )}
              </div>
            </div>
            <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4 sm:px-6">
              {thread.length === 0 && (
                <div className="max-w-[82%] self-start rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-sm leading-6 text-stone-700 shadow-sm">
                  Démarrez la conversation avec {activeConversation.peerName}.
                </div>
              )}
              {thread.map((message) => {
                const mine = message.senderId === currentUserId;
                return (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                      mine ? "self-end rounded-br-sm bg-emerald-900 text-white" : "self-start rounded-bl-sm bg-white text-stone-700 shadow-sm"
                    }`}
                  >
                    {message.body}
                    <span className={`mt-1 block text-[10px] ${mine ? "text-emerald-200" : "text-stone-400"}`}>
                      {new Date(message.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </motion.div>
                );
              })}
            </div>
            <form onSubmit={submit} className="flex gap-2 border-t border-stone-200 bg-[#faf9f4] p-3 sm:p-4">
              <input
                name="message"
                autoFocus
                placeholder="Écrivez votre message..."
                className="min-w-0 flex-1 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-700"
              />
              <button
                disabled={sending}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-950 text-white transition hover:bg-emerald-800 disabled:opacity-50"
                aria-label="Envoyer"
              >
                <Send size={17} />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );

  if (variant === "modal") {
    return (
      <ModalShell onClose={onClose!} label="Messagerie Économia" wide>
        <div className="h-[calc(100dvh-env(safe-area-inset-top))] min-h-0 sm:h-[min(720px,calc(100dvh-2rem))]">
          {mainBody}
        </div>
      </ModalShell>
    );
  }
  return mainBody;
}
