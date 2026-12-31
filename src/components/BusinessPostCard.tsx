import { useState } from "react";
import { VideoWatermark } from "./VideoWatermark";
import { MessageCircle, Trash2, LoaderCircle, BadgeCheck, Share2, ArrowRight } from "lucide-react";
import {
  fetchPostComments,
  addPostComment,
  type BusinessPost,
  type BusinessPostComment,
} from "../lib/database";
import { formatRelativeTime } from "../lib/format";

// Carte de publication d'entreprise — deux usages :
// 1) dans l'espace entreprise / profil public (sans identité de page, en-tête historique),
// 2) dans le feed communauté (avec `business` : avatar, nom, secteur, partage, "Voir la page").
export type FeedBusiness = {
  name: string;
  ownerId: string;
  logoUrl: string | null;
  sector: string | null;
  city: string | null;
  isVerified: boolean;
};

export function BusinessPostCard({
  post,
  canDelete,
  onDeleted,
  business,
  onOpenBusiness,
  onShare,
}: {
  post: BusinessPost;
  canDelete: boolean;
  onDeleted: () => void;
  business?: FeedBusiness;
  onOpenBusiness?: (ownerId: string) => void;
  onShare?: () => void;
}) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<BusinessPostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);

  const openComments = () => {
    setCommentsOpen((current) => !current);
    if (!commentsOpen && !comments.length) {
      setLoadingComments(true);
      fetchPostComments(post.id).then(setComments).finally(() => setLoadingComments(false));
    }
  };

  const submitComment = async () => {
    if (!draft.trim()) return;
    setPosting(true);
    try {
      await addPostComment(post.id, draft.trim());
      setDraft("");
      const refreshed = await fetchPostComments(post.id);
      setComments(refreshed);
    } catch {
      // Échec silencieux ici : le champ reste rempli, l'utilisateur peut réessayer.
    } finally {
      setPosting(false);
    }
  };

  const avatar = (() => {
    if (!business) return null;
    if (business.logoUrl) {
      return <img src={business.logoUrl} alt="" className="h-11 w-11 rounded-full object-cover" />;
    }
    const initials = business.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "").join("");
    return (
      <span className="grid h-11 w-11 place-items-center rounded-full bg-emerald-950 text-sm font-black text-lime-300">
        {initials || "É"}
      </span>
    );
  })();

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition-shadow duration-300 hover:shadow-lg hover:shadow-emerald-950/5">
      {business ? (
        <div className="flex items-center gap-3 px-4 pt-4">
          {avatar}
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onOpenBusiness?.(business.ownerId)}
              className="flex max-w-full items-center gap-1.5 text-left text-sm font-black leading-tight text-stone-900 hover:text-emerald-900"
            >
              <span className="truncate">{business.name}</span>
              {business.isVerified && <BadgeCheck size={14} className="shrink-0 text-emerald-700" />}
            </button>
            <p className="mt-0.5 truncate text-[11px] font-medium text-stone-400">
              {[business.sector, business.city].filter(Boolean).join(" · ")}
              {business.sector || business.city ? " · " : ""}{formatRelativeTime(post.createdAt)}
            </p>
          </div>
          {onShare && (
            <button
              type="button"
              onClick={onShare}
              aria-label="Partager cette publication"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-emerald-900"
            >
              <Share2 size={17} />
            </button>
          )}
          {onOpenBusiness && (
            <button
              type="button"
              onClick={() => onOpenBusiness(business.ownerId)}
              aria-label="Voir la page de l'entreprise"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-stone-400 transition hover:bg-emerald-50 hover:text-emerald-900"
            >
              <ArrowRight size={17} />
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2 px-4 pt-4">
          <div>
            <p className="text-sm font-bold text-stone-900">{post.authorName}</p>
            <p className="text-[11px] text-stone-400">{new Date(post.createdAt).toLocaleString("fr-FR")}</p>
          </div>
          {canDelete && (
            <button onClick={onDeleted} className="grid h-8 w-8 place-items-center rounded-full text-stone-400 hover:bg-rose-50 hover:text-rose-700" aria-label="Supprimer">
              <Trash2 size={15} />
            </button>
          )}
        </div>
      )}

      <div className="px-4 pb-4 pt-3">
        {post.content && <p className="text-sm leading-6 text-stone-700">{post.content}</p>}
      </div>
      {post.mediaUrl && post.mediaType === "image" && (
        <img src={post.mediaUrl} alt="" loading="lazy" decoding="async" className="max-h-[28rem] w-full object-cover" />
      )}
      {post.mediaUrl && post.mediaType === "video" && (
        <span className="relative block"><video src={post.mediaUrl} controls playsInline className="max-h-[28rem] w-full bg-black object-contain" /><VideoWatermark /></span>
      )}

      <div className="px-4 pb-4 pt-3">
        <div className="flex items-center gap-4">
          <button onClick={openComments} className="flex items-center gap-1.5 text-xs font-bold text-stone-500 transition hover:text-emerald-800">
            <MessageCircle size={15} /> {post.commentsCount > 0 ? `${post.commentsCount} commentaire${post.commentsCount > 1 ? "s" : ""}` : "Commenter"}
          </button>
          {business && (
            <button
              type="button"
              onClick={() => onOpenBusiness?.(business.ownerId)}
              className="text-xs font-black text-emerald-900 transition hover:underline"
            >
              Voir la page
            </button>
          )}
        </div>

        {commentsOpen && (
          <div className="mt-3 space-y-3 border-t border-stone-100 pt-3">
            {loadingComments ? (
              <LoaderCircle size={16} className="animate-spin text-stone-400" />
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="rounded-xl bg-stone-50 px-3 py-2">
                  <p className="text-xs font-bold text-stone-800">{comment.authorName}</p>
                  <p className="mt-0.5 text-sm text-stone-600">{comment.content}</p>
                </div>
              ))
            )}
            <div className="flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void submitComment(); }}
                placeholder="Écrire un commentaire..."
                aria-label="Écrire un commentaire"
                className="min-w-0 flex-1 rounded-full border border-stone-200 px-3 py-2 text-xs outline-none focus:border-emerald-700"
              />
              <button disabled={posting || !draft.trim()} onClick={submitComment} className="rounded-full bg-emerald-950 px-4 py-2 text-xs font-black text-white disabled:opacity-50">Envoyer</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
