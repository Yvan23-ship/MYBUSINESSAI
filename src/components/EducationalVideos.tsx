import { motion } from "framer-motion";
import { BookOpen, Film, Play } from "lucide-react";

// Type partagé + cartes de vidéos éducatives (« Savoir-Faire »).
// Utilisé par la page d'accueil, /savoir-faire et /opportunites.
export type EducationalVideo = {
  id: number;
  title: string;
  description: string;
  category: "Entrepreneuriat" | "Marketing" | "Finance" | "Agriculture" | "Numérique" | "Opportunités";
  level: "Débutant" | "Intermédiaire" | "Tous niveaux";
  creator: string;
  videoUrl: string;
  thumbnailUrl?: string;
  duration: number;
  views: number;
  publishedAt: string;
  status: "Publié" | "En attente" | "Masqué";
  uploadFile?: File;
  databaseId?: string;
};

export const videoCategories = ["Toutes", "Entrepreneuriat", "Marketing", "Finance", "Agriculture", "Numérique", "Opportunités"] as const;

export const formatDuration = (seconds: number) => {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const minutes = Math.floor(safeSeconds / 60);
  return `${minutes}:${String(safeSeconds % 60).padStart(2, "0")}`;
};

export function getDriveEmbedUrl(url: string): string | null {
  const patterns = [
    /drive\.google\.com\/file\/d\/([\w-]+)/,
    /drive\.google\.com\/open\?id=([\w-]+)/,
    /drive\.google\.com\/uc\?id=([\w-]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return `https://drive.google.com/file/d/${match[1]}/preview`;
  }
  return null;
}

export function EducationalVideoCard({ video, onOpen, sponsored = false }: { video: EducationalVideo; onOpen: () => void; sponsored?: boolean }) {
  const driveEmbedUrl = getDriveEmbedUrl(video.videoUrl);
  return (
    <motion.article initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-30px" }} whileHover={{ y: -4 }} className="group min-w-0">
      <button onClick={onOpen} className="block w-full text-left">
        <span className="relative block aspect-video overflow-hidden rounded-[1.25rem] bg-emerald-950">
          {video.thumbnailUrl ? (
            <img src={video.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
          ) : driveEmbedUrl ? (
            <span className="grid h-full w-full place-items-center bg-gradient-to-br from-emerald-900 to-emerald-950 text-lime-300"><Film size={28} /></span>
          ) : (
            <video src={video.videoUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
          )}
          <span className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
          <span className="absolute inset-0 grid place-items-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-white/90 text-emerald-950 shadow-lg transition group-hover:scale-110"><Play size={20} fill="currentColor" /></span></span>
          <span className="absolute bottom-3 right-3 rounded-md bg-black/75 px-2 py-1 text-[10px] font-black text-white">{formatDuration(video.duration)}</span>
          {video.status !== "Publié" && <span className="absolute left-3 top-3 rounded-full bg-amber-100 px-3 py-1 text-[10px] font-black text-amber-800">{video.status}</span>}
          {sponsored && <span className="absolute left-3 bottom-3 flex items-center gap-1 rounded-full bg-lime-400/95 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] text-emerald-950 shadow">Sponsorisé</span>}
        </span>
        <span className="mt-4 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.13em] text-emerald-700"><BookOpen size={14} /> {video.category} · {video.level}</span>
        <span className="mt-2 line-clamp-2 text-lg font-black leading-snug text-stone-900 transition group-hover:text-emerald-800">{video.title}</span>
        <span className="mt-2 flex items-center justify-between gap-3 text-xs text-stone-500"><span className="truncate">{video.creator}</span><span className="shrink-0">{video.views.toLocaleString("fr-FR")} vues</span></span>
      </button>
    </motion.article>
  );
}
