import { Leaf } from "lucide-react";

/**
 * Insigne Économia pour la LECTURE (vidéos historiques ou trop longues
 * pour l'incrustation fichier). S'affiche en bas à droite, non interactif.
 * Les nouvelles vidéos portent l'insigne gravé dans le fichier — cet
 * overlay double la marque à l'écran, il ne remplace pas la gravure.
 */
export function VideoWatermark({ compact = false }: { compact?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute right-2 bottom-2 z-10 flex select-none items-center gap-1.5 rounded-full bg-emerald-950/60 font-black text-white backdrop-blur-[2px] ${compact ? "px-2 py-0.5 text-[9px]" : "px-2.5 py-1 text-[11px]"}`}
    >
      <Leaf size={compact ? 9 : 12} strokeWidth={2.5} className="text-lime-300" />
      <span className="leading-none">Économia</span>
      {!compact && <span className="hidden leading-none font-semibold text-lime-200/80 min-[480px]:inline">· economia-ten.vercel.app</span>}
    </div>
  );
}
