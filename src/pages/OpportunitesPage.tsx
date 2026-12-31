import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Film,
  MapPin,
  Plus,
  ShieldCheck,
  TrendingUp,
  Truck,
  Handshake,
  Banknote,
  Building2,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";
import {
  fetchOpportunities,
  opportunityTypeLabel,
  opportunityTypes,
  type Opportunity,
  type OpportunityType,
} from "../lib/opportunities";
import { OpportunityComposer } from "../components/OpportunityComposer";
import { EducationalVideoCard, type EducationalVideo } from "../components/EducationalVideos";
import { fetchActiveBoostIds } from "../lib/sponsored";

const typeIcons: Record<OpportunityType, typeof Briefcase> = {
  investment: TrendingUp,
  financing: Banknote,
  commercial: Briefcase,
  transport: Truck,
  partnership: Handshake,
  professional: Building2,
};

const timeAgo = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `il y a ${Math.max(1, minutes)} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "hier";
  if (days < 30) return `il y a ${days} j`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};

// Page /opportunites — opportunités économiques publiées par la communauté :
// investissement, financement, commerce, transport, partenariats, demandes pro.
export function OpportunitesPage({
  isAuthenticated,
  onRequireAuth,
  onOpenProfile,
  videos,
  onOpenVideo,
  onPublishVideo,
}: {
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onOpenProfile: (authorId: string) => void;
  videos: EducationalVideo[];
  onOpenVideo: (video: EducationalVideo) => void;
  onPublishVideo: () => void;
}) {
  const [type, setType] = useState<OpportunityType | "all">("all");
  const [items, setItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    fetchOpportunities(type)
      .then((result) => { if (!cancelled) setItems(result); })
      .catch(() => { if (!cancelled) setError("Les opportunités n'ont pas pu être chargées. Réessayez plus tard."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [type]);

  const [boostedIds, setBoostedIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    fetchActiveBoostIds().then(setBoostedIds).catch(() => undefined);
  }, []);

  const opportunityVideos = useMemo(() => {
    const list = videos.filter((video) => video.category === "Opportunités" && video.status !== "Masqué");
    // Contenus sponsorisés (boost actif) en premier, ordre relatif conservé
    const isBoosted = (video: EducationalVideo) => Boolean(video.databaseId && boostedIds.has(video.databaseId));
    return [...list].sort((a, b) => Number(isBoosted(b)) - Number(isBoosted(a))).slice(0, 8);
  }, [videos, boostedIds]);

  const startPublish = () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setComposerOpen(true);
  };

  return (
    <div className="min-h-[100dvh] bg-[#f7f5ed] pb-28 pt-[68px] sm:pt-[72px]">
      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-10 md:px-8 xl:px-12">
        {/* En-tête */}
        <div className="relative overflow-hidden rounded-[1.5rem] bg-emerald-950 p-6 text-white sm:rounded-[2rem] sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-lime-300/10 blur-3xl"
          />
          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-lime-300"><TrendingUp size={16} /> Opportunités économiques</p>
              <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-5xl">Des opportunités à saisir, publiées par la communauté.</h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/70 sm:text-base">Investissement, financement, commerce, transport, partenariats et demandes professionnelles — directement issus des acteurs locaux.</p>
            </div>
            <button onClick={startPublish} className="flex min-h-12 w-fit shrink-0 items-center gap-2 rounded-full bg-lime-300 px-6 py-3.5 text-sm font-black text-emerald-950 transition hover:bg-lime-200">
              <Plus size={18} /> Publier une opportunité
            </button>
          </div>
        </div>

        {notice && (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800"><CheckCircle2 size={17} /> {notice}</p>
        )}

        {/* Filtres par type */}
        <div className="no-scrollbar -mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-2" role="tablist" aria-label="Filtrer par type">
          {opportunityTypes.map((item) => (
            <button
              key={item.value}
              role="tab"
              aria-selected={type === item.value}
              onClick={() => setType(item.value as OpportunityType | "all")}
              className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-black transition ${type === item.value ? "border-emerald-950 bg-emerald-950 text-white" : "border-emerald-200 bg-white text-emerald-900 hover:border-emerald-600"}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Liste */}
        {loading ? (
          <div className="grid place-items-center py-20 text-sm text-stone-500"><LoaderCircle size={22} className="animate-spin" /></div>
        ) : error ? (
          <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm font-bold text-rose-700">{error}</div>
        ) : items.length === 0 ? (
          <div className="mt-6 rounded-[1.5rem] border border-dashed border-emerald-300 bg-white px-6 py-16 text-center">
            <Briefcase size={30} className="mx-auto text-emerald-300" />
            <p className="mt-3 font-display text-2xl font-semibold text-emerald-950">Aucune opportunité pour l'instant</p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">Soyez le premier à publier un besoin de financement, un projet d'investissement, une demande de transport ou un partenariat.</p>
            <button onClick={startPublish} className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald-950 px-6 text-sm font-black text-white transition hover:bg-emerald-800"><Plus size={17} /> Publier une opportunité</button>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => {
              const Icon = typeIcons[item.type];
              return (
                <motion.article
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex min-w-0 flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-black uppercase tracking-wide text-emerald-800 ring-1 ring-inset ring-emerald-200">
                      <Icon size={12} /> {opportunityTypeLabel[item.type]}
                    </span>
                    <span className="text-[11px] font-semibold text-stone-400">{timeAgo(item.createdAt)}</span>
                  </div>
                  <h2 className="mt-3 text-lg font-black leading-snug text-stone-900">{item.title}</h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-6 text-stone-600">{item.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-stone-500">
                    {item.city && <span className="flex items-center gap-1"><MapPin size={12} /> {item.city}</span>}
                    {item.budgetAmount !== null && (
                      <span className="font-black text-emerald-800">{item.budgetAmount.toLocaleString("fr-FR")} {item.currency}</span>
                    )}
                  </div>
                  <button onClick={() => onOpenProfile(item.authorId)} className="mt-4 flex items-center justify-between gap-3 border-t border-stone-100 pt-4 text-left transition hover:opacity-80">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-950 text-[10px] font-black text-lime-300">{item.authorName.slice(0, 2).toUpperCase()}</span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1 truncate text-xs font-black text-stone-800">{item.authorName}{item.authorVerified && <BadgeCheck size={13} className="shrink-0 text-emerald-700" />}</span>
                        <span className="block text-[10px] font-semibold text-stone-400">Voir le profil public</span>
                      </span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-stone-300" />
                  </button>
                </motion.article>
              );
            })}
          </div>
        )}

        <p className="mt-6 flex items-center justify-center gap-2 text-center text-[11px] font-semibold text-stone-400"><ShieldCheck size={13} /> Publication immédiate · la communauté et l'administration modèrent le contenu.</p>

        {/* Vidéos liées : Économia Media — Opportunités */}
        {opportunityVideos.length > 0 && (
          <div className="mt-12">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-emerald-700"><Film size={14} /> Économia Media</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-emerald-950 sm:text-3xl">Inspirez-vous avant de vous lancer</h2>
              </div>
              <button onClick={onPublishVideo} className="shrink-0 rounded-full border border-emerald-200 bg-white px-4 py-2 text-xs font-black text-emerald-800">Publier une vidéo</button>
            </div>
            <div className="no-scrollbar -mx-1 mt-5 flex gap-4 overflow-x-auto px-1 pb-3">
              {opportunityVideos.map((video) => (
                <div key={video.id} className="w-[280px] shrink-0 sm:w-[320px]">
                  <EducationalVideoCard video={video} onOpen={() => onOpenVideo(video)} sponsored={Boolean(video.databaseId && boostedIds.has(video.databaseId))} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {composerOpen && (
        <OpportunityComposer
          onClose={() => setComposerOpen(false)}
          onCreated={() => {
            setComposerOpen(false);
            setNotice("Votre opportunité est en ligne. La communauté peut désormais la voir.");
            fetchOpportunities(type).then(setItems).catch(() => undefined);
            window.setTimeout(() => setNotice(""), 4000);
          }}
        />
      )}
    </div>
  );
}
