import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, Film, Building2, ChevronRight, Command } from "lucide-react";
import type { Product } from "../lib/marketplace";
import { formatPrice } from "../lib/marketplace";
import type { EducationalVideo } from "./EducationalVideos";
import { fetchBusinessDirectory, type DirectoryBusiness } from "../lib/database";

// Normalise pour la recherche : minuscules + sans accents.
const normalize = (value: string) =>
  value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Palette de commande globale (Ctrl/Cmd + K) : recherche en direct dans les
// annonces, les vidéos Savoir-Faire et les pages entreprises, sans rechargement.
export function GlobalSearch({
  open,
  onClose,
  products,
  videos,
  onOpenProduct,
  onOpenVideo,
  onOpenBusiness,
}: {
  open: boolean;
  onClose: () => void;
  products: Product[];
  videos: EducationalVideo[];
  onOpenProduct: (product: Product) => void;
  onOpenVideo: (video: EducationalVideo) => void;
  onOpenBusiness: (ownerId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [businesses, setBusinesses] = useState<DirectoryBusiness[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    if (!businesses) {
      fetchBusinessDirectory()
        .then(setBusinesses)
        .catch(() => setBusinesses([]));
    }
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const needle = normalize(query.trim());
  const matches = (...fields: (string | null | undefined)[]) =>
    fields.some((field) => field && normalize(field).includes(needle));

  const productHits = useMemo(
    () => (needle ? products.filter((product) => product.status !== "Masqué" && matches(product.title, product.category, product.location, product.seller)).slice(0, 4) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [needle, products],
  );
  const videoHits = useMemo(
    () => (needle ? videos.filter((video) => video.status !== "Masqué" && matches(video.title, video.category, video.creator)).slice(0, 4) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [needle, videos],
  );
  const businessHits = useMemo(
    () => (needle && businesses ? businesses.filter((business) => matches(business.name, business.sector, business.city)).slice(0, 4) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [needle, businesses],
  );

  if (!open) return null;
  const total = productHits.length + videoHits.length + businessHits.length;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-emerald-950/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label="Recherche globale Économia"
    >
      <div className="mt-[8vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl shadow-emerald-950/30 ring-1 ring-black/5">
        <div className="flex items-center gap-3 border-b border-stone-200 px-5 py-4">
          <Search size={20} className="shrink-0 text-emerald-800" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Chercher une offre, une vidéo, une entreprise…"
            aria-label="Recherche globale"
            className="w-full bg-transparent text-base text-stone-900 outline-none placeholder:text-stone-400"
          />
          <kbd className="hidden shrink-0 rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-[10px] font-bold text-stone-400 sm:block">Échap</kbd>
          <button onClick={onClose} aria-label="Fermer la recherche" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700">
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[64vh] overflow-y-auto p-3">
          {!needle ? (
            <div className="px-4 py-10 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-800"><Command size={22} /></span>
              <p className="mt-4 text-sm font-bold text-stone-700">Une seule barre, tout le marché</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-6 text-stone-500">Annonces, vidéos Savoir-Faire et pages entreprises — résultats instantanés, accents indifférents.</p>
            </div>
          ) : total === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-bold text-stone-700">Aucun résultat pour « {query.trim()} »</p>
              <p className="mt-1 text-xs text-stone-500">Essayez un terme plus court, un autre quartier ou une catégorie.</p>
            </div>
          ) : (
            <>
              {productHits.length > 0 && (
                <section aria-label="Offres">
                  <p className="px-3 pb-1.5 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Offres</p>
                  {productHits.map((product) => (
                    <button key={product.id} onClick={() => onOpenProduct(product)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-50">
                      <img src={product.image} alt="" loading="lazy" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-stone-900">{product.title}</span>
                        <span className="mt-0.5 block text-[11px] text-stone-500">{product.location} · <span className="font-bold text-emerald-950">{formatPrice(product.price)}</span></span>
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-stone-300" />
                    </button>
                  ))}
                </section>
              )}
              {videoHits.length > 0 && (
                <section aria-label="Vidéos" className="mt-1">
                  <p className="px-3 pb-1.5 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Savoir-Faire</p>
                  {videoHits.map((video) => (
                    <button key={video.id} onClick={() => onOpenVideo(video)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-50">
                      <span className="relative grid h-12 w-[4.75rem] shrink-0 place-items-center overflow-hidden rounded-lg bg-emerald-950 text-lime-300">
                        {video.thumbnailUrl && <img src={video.thumbnailUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />}
                        <Film size={17} className="relative drop-shadow" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 text-sm font-bold text-stone-900">{video.title}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-stone-500">{video.creator} · {video.category}</span>
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-stone-300" />
                    </button>
                  ))}
                </section>
              )}
              {businessHits.length > 0 && (
                <section aria-label="Entreprises" className="mt-1">
                  <p className="px-3 pb-1.5 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Pages entreprises</p>
                  {businessHits.map((business) => (
                    <button key={business.ownerId} onClick={() => onOpenBusiness(business.ownerId)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-50">
                      {business.logoUrl ? (
                        <img src={business.logoUrl} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                      ) : (
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-emerald-950 text-[11px] font-black text-lime-300">{business.name.trim().slice(0, 2).toUpperCase()}</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-stone-900">{business.name}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-stone-500">{[business.sector, business.city].filter(Boolean).join(" · ") || "Page entreprise"}</span>
                      </span>
                      <Building2 size={16} className="shrink-0 text-stone-300" />
                    </button>
                  ))}
                </section>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-stone-100 px-5 py-2.5 text-[10px] font-semibold text-stone-400">
          <span>Recherche instantanée sur la plateforme</span>
          <span className="hidden items-center gap-1.5 sm:flex"><kbd className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5">Ctrl</kbd>+<kbd className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5">K</kbd> rouvrir</span>
        </div>
      </div>
    </div>
  );
}
