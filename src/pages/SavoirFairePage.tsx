import { useEffect, useMemo, useState } from "react";
import { Film, UploadCloud, Users, Play, X, Eye } from "lucide-react";
import { EducationalVideoCard, videoCategories, type EducationalVideo } from "../components/EducationalVideos";
import { fetchActiveBoostIds } from "../lib/sponsored";

// Page /savoir-faire (alias /videos) — bibliothèque vidéo des acteurs locaux :
// tutoriels, démonstrations, présentations d'entreprises, formations.
export function SavoirFairePage({
  videos,
  onOpenVideo,
  onPublishVideo,
}: {
  videos: EducationalVideo[];
  onOpenVideo: (video: EducationalVideo) => void;
  onPublishVideo: () => void;
}) {
  const [category, setCategory] = useState<(typeof videoCategories)[number]>("Toutes");
  const [boostedIds, setBoostedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchActiveBoostIds().then(setBoostedIds).catch(() => undefined);
  }, []);
  // Reprise façon YouTube : mémoire locale de la dernière vidéo regardée.
  const [resume, setResume] = useState<EducationalVideo | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("economia-last-video");
      if (!raw) return;
      const saved = JSON.parse(raw) as { databaseId?: string | null; id?: number; at?: number };
      if (saved.at && Date.now() - saved.at > 45 * 24 * 60 * 60 * 1000) return; // au-delà de 45 jours, on oublie
      const match = videos.find((video) => (saved.databaseId && video.databaseId === saved.databaseId) || (!saved.databaseId && video.id === saved.id));
      if (match) setResume(match);
    } catch {
      // stockage indisponible : pas de bannière, pas d'erreur
    }
  }, [videos]);

  const dismissResume = () => {
    setResume(null);
    try { localStorage.removeItem("economia-last-video"); } catch { /* rien */ }
  };

  const publishedVideos = videos.filter((video) => video.status !== "Masqué");
  const totalViews = publishedVideos.reduce((sum, video) => sum + video.views, 0);

  const visible = useMemo(() => {
    const list = videos.filter((video) => video.status !== "Masqué" && (category === "Toutes" || video.category === category));
    // Contenus sponsorisés (boost actif) en premier, ordre relatif conservé
    const isBoosted = (video: EducationalVideo) => Boolean(video.databaseId && boostedIds.has(video.databaseId));
    return [...list].sort((a, b) => Number(isBoosted(b)) - Number(isBoosted(a)));
  }, [videos, category, boostedIds]);

  return (
    <div className="min-h-[100dvh] bg-[#edf3ec] pb-28 pt-[68px] sm:pt-[72px]">
      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-10 md:px-8 xl:px-12">
        {/* En-tête */}
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-emerald-700"><Film size={16} /> Économia Media · Savoir-Faire</p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-emerald-950 sm:text-6xl">Apprenez auprès de celles et ceux qui font.</h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-stone-600 sm:text-base">Producteurs, artisans et entrepreneurs partagent leur méthode : marketing, finance, agriculture, numérique et opportunités.</p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold text-emerald-800"><Users size={14} /> {publishedVideos.length} vidéo{publishedVideos.length > 1 ? "s" : ""} publiée{publishedVideos.length > 1 ? "s" : ""} par la communauté <span className="text-stone-300">·</span> <Eye size={14} /> {totalViews.toLocaleString("fr-FR")} vues cumulées</p>
          </div>
          <button onClick={onPublishVideo} className="flex min-h-12 w-fit shrink-0 items-center gap-2 rounded-full bg-emerald-950 px-6 py-3.5 text-sm font-black text-white transition hover:bg-emerald-800"><UploadCloud size={18} /> Publier une vidéo</button>
        </div>

        {/* Reprise : Continuer à regarder */}
        {resume && (
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white p-3 shadow-sm sm:gap-5 sm:p-4">
            <button onClick={() => onOpenVideo(resume)} className="flex min-w-0 flex-1 items-center gap-3 text-left sm:gap-4">
              <span className="relative block h-16 w-28 shrink-0 overflow-hidden rounded-xl bg-emerald-950 sm:h-20 sm:w-36">
                {resume.thumbnailUrl ? (
                  <img src={resume.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full w-full place-items-center text-lime-300"><Film size={20} /></span>
                )}
                <span className="absolute inset-0 grid place-items-center bg-black/25"><span className="grid h-8 w-8 place-items-center rounded-full bg-white/90 text-emerald-950"><Play size={14} fill="currentColor" /></span></span>
              </span>
              <span className="min-w-0">
                <span className="block text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">Continuer à regarder</span>
                <span className="mt-1 line-clamp-2 block text-sm font-bold leading-snug text-stone-900 sm:text-base">{resume.title}</span>
                <span className="mt-1 block truncate text-[11px] text-stone-400">{resume.creator}</span>
              </span>
            </button>
            <button onClick={dismissResume} aria-label="Retirer la reprise" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"><X size={17} /></button>
          </div>
        )}

        {/* Catégories */}
        <div className="no-scrollbar -mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-2" role="tablist" aria-label="Catégories de vidéos">
          {videoCategories.map((item) => (
            <button
              key={item}
              role="tab"
              aria-selected={category === item}
              onClick={() => setCategory(item)}
              className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-black transition ${category === item ? "border-emerald-950 bg-emerald-950 text-white" : "border-emerald-200 bg-white/60 text-emerald-800 hover:border-emerald-600"}`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* Grille de lecture */}
        {visible.length ? (
          <div className="mt-6 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {visible.map((video) => <EducationalVideoCard key={video.id} video={video} onOpen={() => onOpenVideo(video)} sponsored={Boolean(video.databaseId && boostedIds.has(video.databaseId))} />)}
          </div>
        ) : (
          <div className="mt-8 border-y border-emerald-200 py-16 text-center">
            <Film size={30} className="mx-auto text-emerald-300" />
            <p className="mt-3 text-sm font-bold text-emerald-950">Aucune vidéo dans cette catégorie pour l'instant.</p>
            <button onClick={onPublishVideo} className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-950 px-5 py-3 text-xs font-black text-white"><UploadCloud size={15} /> Soyez le premier à publier</button>
          </div>
        )}
      </div>
    </div>
  );
}
