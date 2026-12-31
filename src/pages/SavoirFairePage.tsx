import { useMemo, useState } from "react";
import { Film, UploadCloud, Users } from "lucide-react";
import { EducationalVideoCard, videoCategories, type EducationalVideo } from "../components/EducationalVideos";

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

  const visible = useMemo(
    () => videos.filter((video) => video.status !== "Masqué" && (category === "Toutes" || video.category === category)),
    [videos, category],
  );

  return (
    <div className="min-h-[100dvh] bg-[#edf3ec] pb-28 pt-[68px] sm:pt-[72px]">
      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-10 md:px-8 xl:px-12">
        {/* En-tête */}
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-emerald-700"><Film size={16} /> Économia Media · Savoir-Faire</p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-emerald-950 sm:text-6xl">Apprenez auprès de celles et ceux qui font.</h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-stone-600 sm:text-base">Producteurs, artisans et entrepreneurs partagent leur méthode : marketing, finance, agriculture, numérique et opportunités.</p>
            <p className="mt-3 flex items-center gap-2 text-xs font-bold text-emerald-800"><Users size={14} /> {videos.filter((v) => v.status !== "Masqué").length} vidéo{videos.length > 1 ? "s" : ""} publiée{videos.length > 1 ? "s" : ""} par la communauté</p>
          </div>
          <button onClick={onPublishVideo} className="flex min-h-12 w-fit shrink-0 items-center gap-2 rounded-full bg-emerald-950 px-6 py-3.5 text-sm font-black text-white transition hover:bg-emerald-800"><UploadCloud size={18} /> Publier une vidéo</button>
        </div>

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
            {visible.map((video) => <EducationalVideoCard key={video.id} video={video} onOpen={() => onOpenVideo(video)} />)}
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
