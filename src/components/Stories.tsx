import { useEffect, useRef, useState } from "react";
import { Plus, X, ChevronLeft, ChevronRight, ShoppingBag, Building2 } from "lucide-react";
import {
  type Story,
  fetchActiveStories,
  fetchMyListingsForStory,
  createStory,
  registerStoryView,
} from "../lib/stories";
import { fetchMyBusiness } from "../lib/database";
import { VideoWatermark } from "./VideoWatermark";

const STORY_DURATION_MS = 6000; // durée d'affichage d'une image (les vidéos vont jusqu'à leur fin)

// ------------------------------------------------------------------
// Barre de stories : cercles horizontaux façon Instagram, + bouton "Créer".
// N'affiche que les stories publiées et non expirées (déjà filtré par fetchActiveStories).
// ------------------------------------------------------------------
export function StoriesBar({ onOpenListing, onOpenBusiness }: {
  onOpenListing: (listingId: string) => void;
  /** Reçoit l'owner_id de la page (story.businessOwnerId), pas businessId. */
  onOpenBusiness: (ownerId: string) => void;
}) {
  const [stories, setStories] = useState<Story[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [showComposer, setShowComposer] = useState(false);
  const [loading, setLoading] = useState(true);
  // Stories déjà vues sur cet appareil (anneau gris) — façon Instagram.
  const [seenIds, setSeenIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("economia-seen-stories") ?? "[]"); } catch { return []; }
  });
  const markSeen = (id: string) => {
    setSeenIds((current) => {
      if (current.includes(id)) return current;
      const next = [...current, id].slice(-300);
      try { localStorage.setItem("economia-seen-stories", JSON.stringify(next)); } catch { /* quota */ }
      return next;
    });
  };

  const load = () => {
    setLoading(true);
    fetchActiveStories()
      .then(setStories)
      .catch(() => setStories([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (!loading && stories.length === 0) {
    // Rien à montrer, mais on garde le bouton "Créer" visible pour amorcer le contenu.
    return (
      <>
        <div className="flex items-center gap-3 overflow-x-auto pb-2">
          <CreateStoryButton onClick={() => setShowComposer(true)} />
          <p className="text-xs text-stone-400">Aucune story pour le moment — sois le premier à en publier une.</p>
        </div>
        {showComposer && (
          <StoryComposer onClose={() => setShowComposer(false)} onCreated={() => { setShowComposer(false); load(); }} />
        )}
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3 overflow-x-auto pb-2">
        <CreateStoryButton onClick={() => setShowComposer(true)} />
        {stories.map((story, index) => {
          const unseen = !seenIds.includes(story.id);
          return (
          <button
            key={story.id}
            type="button"
            onClick={() => setActiveIndex(index)}
            className="group w-[76px] shrink-0 text-center"
          >
            <span className={`mx-auto block h-[68px] w-[68px] rounded-full p-[2.5px] shadow-md transition duration-300 group-hover:scale-105 group-hover:shadow-lg ${unseen ? "bg-[linear-gradient(135deg,#bef264,#047857,#f59e0b)] shadow-emerald-900/20" : "bg-stone-300 shadow-stone-400/20"}`}>
              <span className="block h-full w-full rounded-full border-2 border-white bg-white p-0.5">
                {story.mediaType === "image" ? (
                  <img src={story.mediaUrl} alt={story.title} className="h-full w-full rounded-full object-cover" />
                ) : (
                  <video src={story.mediaUrl} className="h-full w-full rounded-full object-cover" muted />
                )}
              </span>
            </span>
            <span className={`mt-2 block truncate text-[11px] font-bold ${unseen ? "text-stone-700" : "text-stone-400"}`}>{story.authorName}</span>
          </button>
          );
        })}
      </div>

      {activeIndex !== null && (
        <StoryViewer
          stories={stories}
          startIndex={activeIndex}
          onClose={() => setActiveIndex(null)}
          onOpenListing={onOpenListing}
          onOpenBusiness={onOpenBusiness}
          onViewed={markSeen}
        />
      )}

      {showComposer && (
        <StoryComposer onClose={() => setShowComposer(false)} onCreated={() => { setShowComposer(false); load(); }} />
      )}
    </>
  );
}

function CreateStoryButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group w-[76px] shrink-0 text-center">
      <span className="relative mx-auto grid h-[68px] w-[68px] place-items-center rounded-full border-2 border-dashed border-emerald-500 bg-emerald-50 text-emerald-800 transition group-hover:bg-emerald-100">
        <Plus size={22} />
        <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-white bg-emerald-950 text-white"><Plus size={13} /></span>
      </span>
      <span className="mt-2 block truncate text-[11px] font-bold text-stone-600">Votre story</span>
    </button>
  );
}

// ------------------------------------------------------------------
// Visionneuse plein écran : barre de progression par story, avance automatique
// (image = timer fixe, vidéo = jusqu'à la fin), zones tactiles gauche/droite,
// lien direct vers le produit ou la page associée (règle du document : jamais
// de story flottante sans contexte commercial).
// ------------------------------------------------------------------
function StoryViewer({ stories, startIndex, onClose, onOpenListing, onOpenBusiness, onViewed }: {
  stories: Story[];
  startIndex: number;
  onClose: () => void;
  onOpenListing: (listingId: string) => void;
  onOpenBusiness: (businessId: string) => void;
  onViewed?: (storyId: string) => void;
}) {
  const [index, setIndex] = useState(startIndex);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef(0);
  const story = stories[index];

  const goTo = (next: number) => {
    if (next < 0) { onClose(); return; }
    if (next >= stories.length) { onClose(); return; }
    setIndex(next);
    setProgress(0);
  };

  useEffect(() => {
    if (!story) return;
    registerStoryView(story.id).catch(() => {});
    onViewed?.(story.id);

    if (story.mediaType === "video") return; // la vidéo pilote elle-même son avancement (onEnded)

    startRef.current = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / STORY_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) { goTo(index + 1); return; }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, story?.id]);

  if (!story) return null;

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/90 p-4">
      <div className="relative flex h-[85vh] w-full max-w-sm flex-col overflow-hidden rounded-2xl bg-black">
        {/* Barres de progression, une par story */}
        <div className="absolute inset-x-2 top-2 z-10 flex gap-1">
          {stories.map((_, i) => (
            <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <div
                className="h-full bg-white transition-[width] duration-100 linear"
                style={{ width: i < index ? "100%" : i === index ? `${progress}%` : "0%" }}
              />
            </div>
          ))}
        </div>

        <button onClick={onClose} className="absolute right-3 top-6 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/40 text-white">
          <X size={18} />
        </button>

        {/* Média */}
        <div className="relative flex-1 bg-stone-900">
          {story.mediaType === "image" ? (
            <img src={story.mediaUrl} alt={story.title} className="h-full w-full object-contain" />
          ) : (
            <video
              key={story.id}
              src={story.mediaUrl}
              className="h-full w-full object-contain"
              autoPlay
              playsInline
              controls={false}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.duration) setProgress((v.currentTime / v.duration) * 100);
              }}
              onEnded={() => goTo(index + 1)}
            />
          )}

          {story.mediaType !== "image" && <VideoWatermark compact />}
          {/* Zones tactiles précédent / suivant */}
          <button onClick={() => goTo(index - 1)} className="absolute inset-y-0 left-0 w-1/3" aria-label="Précédent" />
          <button onClick={() => goTo(index + 1)} className="absolute inset-y-0 right-0 w-1/3" aria-label="Suivant" />
        </div>

        {/* Pied : auteur + lien vers le produit/page associé */}
        <div className="flex items-center justify-between gap-3 bg-black/70 p-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">{story.authorName}</p>
            <p className="truncate text-xs text-white/70">{story.title}</p>
          </div>
          {story.listingId ? (
            <button
              onClick={() => onOpenListing(story.listingId!)}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-lime-400 px-3 py-2 text-xs font-black text-emerald-950"
            >
              <ShoppingBag size={14} /> {story.listingTitle ?? "Voir le produit"}
            </button>
          ) : story.businessOwnerId ? (
            <button
              onClick={() => onOpenBusiness(story.businessOwnerId!)}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-lime-400 px-3 py-2 text-xs font-black text-emerald-950"
            >
              <Building2 size={14} /> Voir la page
            </button>
          ) : null}
        </div>

        {/* Flèches desktop (les zones tactiles suffisent au mobile) */}
        <button onClick={() => goTo(index - 1)} className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white md:block">
          <ChevronLeft size={20} />
        </button>
        <button onClick={() => goTo(index + 1)} className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white md:block">
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Formulaire de création : impose le choix d'un produit OU de "Ma page"
// avant de pouvoir valider — règle non négociable du document, appliquée
// aussi côté data (stories.ts refuse sans l'un des deux).
// ------------------------------------------------------------------
export function StoryComposer({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [target, setTarget] = useState<{ type: "listing" | "business"; id: string } | null>(null);
  const [myListings, setMyListings] = useState<{ id: string; title: string; image: string | null }[]>([]);
  const [myBusinessId, setMyBusinessId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMyListingsForStory().then(setMyListings).catch(() => setMyListings([]));
    fetchMyBusiness().then((b) => setMyBusinessId(b?.id ?? null)).catch(() => setMyBusinessId(null));
  }, []);

  const chooseFile = (selected: File | undefined) => {
    if (!selected) return;
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };

  const submit = async () => {
    setError(null);
    if (!file) { setError("Choisissez une photo ou une vidéo."); return; }
    if (!target) { setError("Choisissez à quel produit ou à quelle page relier cette story."); return; }
    if (title.trim().length < 2) { setError("Ajoutez un court titre."); return; }

    setSubmitting(true);
    try {
      await createStory({
        title: title.trim(),
        mediaFile: file,
        listingId: target.type === "listing" ? target.id : undefined,
        businessId: target.type === "business" ? target.id : undefined,
      });
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-emerald-950">Nouvelle story</h3>
          <button onClick={onClose}><X size={20} className="text-stone-400" /></button>
        </div>

        {/* Média */}
        <label className="flex h-40 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-stone-200 bg-stone-50">
          {preview ? (
            file?.type.startsWith("video/") ? (
              <video src={preview} className="h-full w-full object-cover" muted />
            ) : (
              <img src={preview} alt="Aperçu" className="h-full w-full object-cover" />
            )
          ) : (
            <span className="text-sm font-semibold text-stone-400">Choisir une photo ou une vidéo</span>
          )}
          <input type="file" accept="image/*,video/mp4" className="hidden" onChange={(e) => chooseFile(e.target.files?.[0])} />
        </label>
        <p className="text-[10px] leading-4 text-stone-400">Les vidéos reçoivent l'insigne Économia, gravé dans le fichier.</p>

        {/* Titre */}
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex. Nouveau stock disponible !"
          className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
          maxLength={280}
        />

        {/* Sélecteur obligatoire : produit ou page */}
        <div>
          <p className="mb-2 text-xs font-black uppercase tracking-wide text-stone-500">Relier à *</p>
          <div className="max-h-40 space-y-1.5 overflow-y-auto">
            {myBusinessId && (
              <button
                onClick={() => setTarget({ type: "business", id: myBusinessId })}
                className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm ${
                  target?.type === "business" ? "border-emerald-600 bg-emerald-50" : "border-stone-200"
                }`}
              >
                <Building2 size={16} className="text-emerald-700" /> Ma page
              </button>
            )}
            {myListings.map((listing) => (
              <button
                key={listing.id}
                onClick={() => setTarget({ type: "listing", id: listing.id })}
                className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm ${
                  target?.type === "listing" && target.id === listing.id ? "border-emerald-600 bg-emerald-50" : "border-stone-200"
                }`}
              >
                <ShoppingBag size={16} className="text-emerald-700" />
                <span className="truncate">{listing.title}</span>
              </button>
            ))}
            {myListings.length === 0 && !myBusinessId && (
              <p className="text-xs text-stone-400">Publiez d'abord une annonce pour pouvoir créer une story.</p>
            )}
          </div>
        </div>

        {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}

        <button
          onClick={submit}
          disabled={submitting}
          className="w-full rounded-xl bg-emerald-950 py-3 text-sm font-black text-lime-300 disabled:opacity-50"
        >
          {submitting ? "Envoi..." : "Publier (en attente de validation)"}
        </button>
      </div>
    </div>
  );
}
