import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X, ImageOff, Images } from "lucide-react";

/**
 * Galerie produit façon Alibaba : image principale + miniatures,
 * compteur, navigation clavier, visionneuse plein écran avec zoom.
 * Fonctionne avec 1..8 photos ; tombe en repli propre sur 1 image.
 */
export function ListingGallery({ photos, title }: { photos: string[]; title: string }) {
  const gallery = photos.filter(Boolean).slice(0, 8);
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  // Remise à zéro si la liste change (nouvelle annonce)
  useEffect(() => { setActive(0); setLightbox(false); setZoomed(false); }, [gallery.length ? gallery[0] : null]);

  const prev = useCallback(() => setActive((i) => (i - 1 + gallery.length) % Math.max(1, gallery.length)), [gallery.length]);
  const next = useCallback(() => setActive((i) => (i + 1) % Math.max(1, gallery.length)), [gallery.length]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(false);
      if (event.key === "ArrowLeft") prev();
      if (event.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, prev, next]);

  if (!gallery.length) {
    return (
      <div className="grid h-[min(42dvh,380px)] min-h-[250px] place-items-center bg-stone-200 text-stone-400 sm:h-[420px] lg:h-auto lg:min-h-[640px] lg:rounded-l-[2rem]">
        <span className="flex flex-col items-center gap-2"><ImageOff size={30} /><span className="text-sm font-semibold">Aucune photo</span></span>
      </div>
    );
  }

  const current = gallery[Math.min(active, gallery.length - 1)];

  return (
    <div className="flex h-full flex-col bg-stone-200 lg:rounded-l-[2rem] lg:overflow-hidden">
      <div className="relative h-[min(42dvh,380px)] min-h-[250px] overflow-hidden sm:h-[420px] lg:h-auto lg:min-h-[560px]">
        <button type="button" onClick={() => setLightbox(true)} aria-label="Agrandir la photo" className="block h-full w-full cursor-zoom-in">
          <img key={current} src={current} alt={title} className="h-full w-full animate-[fadeIn_0.35s_ease] object-cover" />
        </button>
        {gallery.length > 1 && (
          <>
            <span className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[11px] font-black text-white backdrop-blur-sm"><Images size={13} /> {active + 1}/{gallery.length}</span>
            <button type="button" onClick={prev} aria-label="Photo précédente" className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm transition hover:bg-black/70"><ChevronLeft size={20} /></button>
            <button type="button" onClick={next} aria-label="Photo suivante" className="absolute right-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm transition hover:bg-black/70"><ChevronRight size={20} /></button>
          </>
        )}
        <span className="pointer-events-none absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm"><Expand size={17} /></span>
      </div>

      {gallery.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto bg-stone-900/90 p-2.5">
          {gallery.map((photo, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Photo ${index + 1}`}
              aria-pressed={index === active}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition sm:h-[4.5rem] sm:w-[4.5rem] ${index === active ? "border-lime-400 ring-2 ring-lime-400/40" : "border-transparent opacity-60 hover:opacity-100"}`}
            >
              <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Visionneuse plein écran avec zoom */}
      {lightbox && (
        <div className="fixed inset-0 z-[200] flex flex-col bg-black/95" role="dialog" aria-modal="true" aria-label={`Galerie — ${title}`}>
          <div className="flex items-center justify-between p-4 text-white">
            <span className="text-sm font-bold text-white/80">{active + 1} / {gallery.length}</span>
            <button onClick={() => setLightbox(false)} aria-label="Fermer la visionneuse" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"><X size={22} /></button>
          </div>
          <div className="relative flex-1 overflow-auto">
            <button type="button" onClick={() => setZoomed((z) => !z)} aria-label={zoomed ? "Réduire le zoom" : "Zoomer"} className="grid h-full w-full cursor-zoom-in place-items-center">
              <img
                src={current}
                alt={title}
                className={zoomed ? "max-h-none w-[170%] max-w-none cursor-zoom-out object-contain" : "max-h-[78vh] max-w-full cursor-zoom-in object-contain"}
              />
            </button>
            {gallery.length > 1 && !zoomed && (
              <>
                <button type="button" onClick={prev} aria-label="Précédente" className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"><ChevronLeft size={26} /></button>
                <button type="button" onClick={next} aria-label="Suivante" className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"><ChevronRight size={26} /></button>
              </>
            )}
          </div>
          <p className="p-4 text-center text-xs text-white/50">Cliquez sur la photo pour {zoomed ? "réduire" : "zoomer"} · Échap pour fermer</p>
        </div>
      )}
    </div>
  );
}
