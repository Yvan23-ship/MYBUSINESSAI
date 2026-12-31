import { useEffect, useMemo, useState } from "react";
import { fetchActiveBoostIds } from "../lib/sponsored";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Check,
  ChevronDown,
  Heart,
  MapPin,
  MessageCircle,
  Play,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  Sprout,
  Film,
  TrendingUp,
  SlidersHorizontal,
  Lock,
  Sparkles,
  Zap,
} from "lucide-react";
import { StoriesBar } from "../components/Stories";
import { CommunityFeed } from "../components/CommunityFeed";
import { AnimatedCounter } from "../components/AnimatedCounter";
import { categories, categoryIcons, formatPrice, type Category, type Product } from "../lib/marketplace";
import { fetchOpportunities, opportunityTypeLabel, type Opportunity } from "../lib/opportunities";
import type { PlatformStats, Testimonial } from "../lib/database";
import { useLanguage } from "../lib/i18n";

const heroImage =
  "https://images.pexels.com/photos/38786760/pexels-photo-38786760.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1200&w=2000";

function ProductCard({
  product,
  favorite,
  onFavorite,
  onOpen,
  index,
  sponsored = false,
}: {
  product: Product;
  favorite: boolean;
  onFavorite: () => void;
  onOpen: () => void;
  index: number;
  sponsored?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.07, 0.28) }}
      whileHover={{ y: -6 }}
      className="group min-w-0"
    >
      <div className="relative mb-4 aspect-[4/3] overflow-hidden rounded-[1.4rem] bg-stone-200 shadow-sm ring-1 ring-black/5 transition-shadow duration-500 group-hover:shadow-2xl group-hover:shadow-emerald-950/20">
        <button
          type="button"
          onClick={onOpen}
          className="block h-full w-full cursor-pointer overflow-hidden"
          aria-label={t("card.viewAria", { title: product.title })}
        >
          <img
            src={product.image}
            alt={product.title}
            className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.06]"
            loading="lazy"
            decoding="async"
          />
        </button>
        {(typeof product.trustScore === "number" && product.trustScore >= 70) || product.verified ? (
          <span className="pointer-events-none absolute left-3 top-3 flex items-center gap-1 rounded-full bg-emerald-950/85 py-1 pl-1.5 pr-2.5 text-[9px] font-black uppercase tracking-[0.08em] text-lime-300 backdrop-blur-sm">
            <BadgeCheck size={12} strokeWidth={2.5} />
            {typeof product.trustScore === "number" && product.trustScore >= 70 ? t("card.trust", { score: Math.round(product.trustScore) }) : t("card.verified")}
          </span>
        ) : null}
        {sponsored && (
          <span className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-lime-400/95 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] text-emerald-950 shadow backdrop-blur-sm">Sponsorisé</span>
        )}
        <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 translate-y-2 rounded-full bg-white/95 px-4 py-2 text-[10px] font-black uppercase tracking-[0.14em] text-emerald-950 opacity-0 shadow-lg backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          {t("card.quickView")}
        </span>
        <button
          type="button"
          onClick={onFavorite}
          aria-label={favorite ? t("card.favRemove") : t("card.favAdd")}
          aria-pressed={favorite}
          className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/90 shadow-sm backdrop-blur transition hover:scale-110 active:scale-90"
        >
          <motion.span
            key={String(favorite)}
            initial={{ scale: favorite ? 0.2 : 1 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 550, damping: 15 }}
            className={favorite ? "text-rose-500" : "text-emerald-950"}
          >
            <Heart size={19} fill={favorite ? "currentColor" : "none"} strokeWidth={2.2} />
          </motion.span>
        </button>
      </div>
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <div className="mb-1.5 flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-700">
          <span>{product.category}</span>
          <span className="flex items-center gap-1 font-medium normal-case tracking-normal text-stone-500">
            <Star size={13} fill="currentColor" className="text-amber-500" />
            {product.rating || t("card.new")}
          </span>
        </div>
        <h3 className="truncate text-[1.05rem] font-bold text-stone-900 transition group-hover:text-emerald-800">
          {product.title}
        </h3>
        <div className="mt-1.5 flex items-end justify-between gap-3">
          <p className="font-display text-xl font-semibold text-emerald-950">
            {formatPrice(product.price)}
            <span className="font-sans text-xs font-medium text-stone-500">{product.unit}</span>
          </p>
          <span className="flex shrink-0 items-center gap-1 text-xs text-stone-500">
            <MapPin size={13} /> {product.location}
          </span>
        </div>
      </button>
    </motion.article>
  );
}

// Section « Les acteurs » : parcours selon le profil, façon onglets.
// Contenu descriptif fixe (pas de chiffres) — sert à expliquer la plateforme.
const ACTOR_JOURNEYS = [
  { id: "buyer", icon: ShoppingCart },
  { id: "seller", icon: Store },
  { id: "producer", icon: Sprout },
  { id: "provider", icon: Briefcase },
] as const;

function ActorsShowcase() {
  const { t } = useLanguage();
  const [active, setActive] = useState(0);
  const actor = ACTOR_JOURNEYS[active];
  const steps = [t(`actors.${actor.id}.step1`), t(`actors.${actor.id}.step2`), t(`actors.${actor.id}.step3`)];
  const Icon = actor.icon;
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
        <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-700">{t("actors.kicker")}</p>
        <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold leading-tight tracking-[-0.04em] text-emerald-950 sm:text-5xl">
          {t("actors.title")}
        </h2>

        <div className="no-scrollbar mt-9 flex gap-2 overflow-x-auto pb-2">
          {ACTOR_JOURNEYS.map((journey, index) => {
            const JourneyIcon = journey.icon;
            return (
              <button
                key={journey.id}
                onClick={() => setActive(index)}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-5 py-3 text-sm font-bold transition ${active === index ? "border-emerald-950 bg-emerald-950 text-white" : "border-stone-300 text-stone-600 hover:border-emerald-700 hover:text-emerald-800"}`}
              >
                <JourneyIcon size={16} /> {t(`actors.${journey.id}.label`)}
              </button>
            );
          })}
        </div>

        <motion.div key={actor.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-8 grid gap-8 rounded-[1.75rem] bg-emerald-950 p-8 text-white sm:p-10 lg:grid-cols-[0.4fr_0.6fr] lg:items-center">
          <div>
            <span className="grid h-14 w-14 place-items-center rounded-full bg-lime-300 text-emerald-950"><Icon size={24} /></span>
            <h3 className="mt-5 font-display text-2xl font-semibold sm:text-3xl">{t(`actors.${actor.id}.title`)}</h3>
          </div>
          <ol className="space-y-4">
            {steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-black">{index + 1}</span>
                <span className="text-sm leading-6 text-white/85">{step}</span>
              </li>
            ))}
          </ol>
        </motion.div>
      </div>
    </section>
  );
}

// Bandeau de statistiques réelles (jamais de chiffres inventés).
function PlatformStatsBanner({ stats }: { stats: PlatformStats }) {
  const { t } = useLanguage();
  const items = [
    { label: t("stats.members"), value: stats.totalUsers },
    { label: t("stats.listings"), value: stats.totalListings },
    { label: t("stats.categories"), value: Object.keys(stats.categoryCounts).length },
  ];
  return (
    <section className="px-4 sm:px-6 md:px-8 xl:px-12">
      <div className="relative mx-auto max-w-[1600px] overflow-hidden rounded-[1.75rem] bg-emerald-950 py-12 text-white ring-1 ring-lime-300/25 sm:py-16">
        <div aria-hidden="true" className="dots-pattern pointer-events-none absolute inset-0 opacity-60" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-lime-400/10 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative">
          <p className="flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-[0.22em] text-lime-300/90">
            <Zap size={12} /> En direct de la plateforme
          </p>
          <div className="mx-auto mt-4 grid max-w-4xl grid-cols-1 gap-8 px-6 sm:grid-cols-3">
            {items.map((item) => (
              <div key={item.label} className="text-center">
                <p className="font-display text-5xl font-black tabular-nums text-transparent sm:text-6xl" style={{ backgroundImage: "linear-gradient(180deg,#ecfccb 0%,#bef264 55%,#65a30d 100%)", WebkitBackgroundClip: "text", backgroundClip: "text" }}><AnimatedCounter value={item.value} /></p>
                <p className="mt-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white/55">{item.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center text-[11px] text-white/35">{t("stats.note")}</p>
        </div>
      </div>
    </section>
  );
}

// Témoignages réels — n'affiche que de vrais avis, sinon la section se masque.
function TestimonialsSection({ testimonials }: { testimonials: Testimonial[] }) {
  const { t } = useLanguage();
  if (!testimonials.length) return null;
  return (
    <section className="bg-[#edf3ec] py-16 sm:py-20">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">{t("testimonials.kicker")}</p>
        <h2 className="mt-3 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">{t("testimonials.title")}</h2>
        <div className="mt-9 grid gap-6 md:grid-cols-3">
          {testimonials.map((testimonial) => (
            <figure key={testimonial.id} className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex gap-0.5 text-amber-500">
                {Array.from({ length: testimonial.rating }).map((_, index) => <Star key={index} size={14} fill="currentColor" />)}
              </div>
              <blockquote className="mt-4 font-display text-lg italic leading-relaxed text-stone-800">« {testimonial.quote} »</blockquote>
              <figcaption className="mt-5 border-t border-stone-200 pt-4">
                <p className="text-sm font-bold text-stone-900">{testimonial.reviewerName}</p>
                <p className="text-xs text-stone-400">{testimonial.meta} · {t("testimonials.verifiedPurchase")}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

// CTA final en double colonne, basé sur le vrai nombre d'utilisateurs.
function JoinSplitCTA({ totalUsers, onBuyerClick, onSellerClick }: { totalUsers: number; onBuyerClick: () => void; onSellerClick: () => void }) {
  const { t, lang } = useLanguage();
  const trustLine = totalUsers >= 20
    ? t("cta.trustMany", { count: totalUsers.toLocaleString(lang === "fr" ? "fr-FR" : "en-US") })
    : t("cta.trustFew");
  return (
    <section className="mx-4 mb-24 mt-16 overflow-hidden rounded-[1.5rem] sm:mx-6 sm:rounded-[2rem] md:mx-8 xl:mx-12">
      <div className="grid md:grid-cols-2">
        <div className="bg-lime-300 p-8 sm:p-12">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-800">{t("cta.buyer.kicker")}</p>
          <h3 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-emerald-950 sm:text-4xl">{t("cta.buyer.title")}</h3>
          <ul className="mt-6 space-y-3 text-sm font-semibold text-emerald-950">
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0" /> {t("cta.buyer.li1")}</li>
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0" /> {t("cta.buyer.li2")}</li>
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0" /> {t("cta.buyer.li3")}</li>
          </ul>
          <button onClick={onBuyerClick} className="mt-7 flex items-center gap-2 rounded-full bg-emerald-950 px-6 py-3.5 text-sm font-black text-white transition hover:bg-emerald-800">
            {t("cta.buyer.button")} <ArrowRight size={16} />
          </button>
        </div>
        <div className="bg-emerald-950 p-8 text-white sm:p-12">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-lime-300">{t("cta.seller.kicker")}</p>
          <h3 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{t("cta.seller.title")}</h3>
          <ul className="mt-6 space-y-3 text-sm font-semibold text-white/85">
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0 text-lime-300" /> {t("cta.seller.li1")}</li>
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0 text-lime-300" /> {t("cta.seller.li2")}</li>
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0 text-lime-300" /> {t("cta.seller.li3")}</li>
          </ul>
          <button onClick={onSellerClick} className="mt-7 flex items-center gap-2 rounded-full bg-lime-300 px-6 py-3.5 text-sm font-black text-emerald-950 transition hover:bg-lime-200">
            {t("cta.seller.button")} <ArrowRight size={16} />
          </button>
        </div>
      </div>
      <p className="mt-6 text-center text-xs font-semibold text-stone-500">{trustLine}</p>
    </section>
  );
}

// Rail horizontal « Produits populaires » : uniquement des annonces réelles,
// classées par note puis volume d'avis.
function PopularProductsRail({ products, onOpen }: { products: Product[]; onOpen: (product: Product) => void }) {
  const { t } = useLanguage();
  const popular = useMemo(
    () => [...products]
      .filter((product) => product.status !== "Masqué")
      .sort((a, b) => (b.rating * Math.log10(b.reviews + 1)) - (a.rating * Math.log10(a.reviews + 1)))
      .slice(0, 10),
    [products],
  );
  if (!popular.length) return null;
  return (
    <section className="pt-16 sm:pt-20">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-700">{t("popular.kicker")}</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.03em] text-emerald-950 sm:text-4xl">{t("popular.title")}</h2>
          </div>
          <span className="hidden text-xs font-semibold text-stone-400 sm:block">{t("popular.note")}</span>
        </div>
        <div className="no-scrollbar -mx-1 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-3">
          {popular.map((product) => (
            <button key={product.id} onClick={() => onOpen(product)} className="group w-40 shrink-0 snap-start text-left sm:w-48">
              <span className="block aspect-[4/3] overflow-hidden rounded-2xl bg-stone-200">
                <img src={product.image} alt={product.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              </span>
              <span className="mt-3 block truncate text-sm font-bold text-stone-800 transition group-hover:text-emerald-800">{product.title}</span>
              <span className="mt-0.5 block text-[11px] font-semibold text-stone-500">{product.location} · {product.rating}/5</span>
              <span className="mt-1 block font-display text-base font-semibold text-emerald-950">{formatPrice(product.price)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// Section « Opportunités d'investissement » : données réelles de la table opportunities.
function InvestmentOpportunities({ onSeeAll }: { onSeeAll: () => void }) {
  const { t, lang } = useLanguage();
  const [items, setItems] = useState<Opportunity[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchOpportunities("investment")
      .then((result) => { if (!cancelled) setItems(result.slice(0, 3)); })
      .catch(() => { if (!cancelled) setItems([]); });
    return () => { cancelled = true; };
  }, []);

  return (
    <section className="pt-16 sm:pt-20">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.22em] text-emerald-700"><TrendingUp size={16} /> {t("investment.kicker")}</p>
            <h2 className="mt-2 max-w-2xl font-display text-3xl font-semibold tracking-[-0.03em] text-emerald-950 sm:text-4xl">{t("investment.title")}</h2>
          </div>
          <button onClick={onSeeAll} className="flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-4 py-2.5 text-xs font-black text-emerald-800 transition hover:border-emerald-600">
            {t("investment.seeAll")} <ArrowRight size={14} />
          </button>
        </div>

        {items === null ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((index) => <div key={index} className="h-44 animate-pulse rounded-2xl bg-stone-200/70" />)}
          </div>
        ) : items.length === 0 ? (
          <button onClick={onSeeAll} className="mt-6 flex w-full flex-col items-start gap-3 rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/50 p-6 text-left transition hover:border-emerald-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              <span className="block text-base font-black text-emerald-950">{t("investment.emptyTitle")}</span>
              <span className="mt-1 block text-sm text-stone-500">{t("investment.emptyBody")}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2 rounded-full bg-emerald-950 px-5 py-3 text-xs font-black text-white">{t("investment.emptyCta")} <ArrowRight size={14} /></span>
          </button>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <button key={item.id} onClick={onSeeAll} className="group flex min-w-0 flex-col rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
                <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide text-emerald-800"><TrendingUp size={12} /> {opportunityTypeLabel[item.type]}</span>
                <span className="mt-2 line-clamp-2 text-base font-black leading-snug text-stone-900">{item.title}</span>
                <span className="mt-1.5 line-clamp-2 text-xs leading-5 text-stone-500">{item.description}</span>
                <span className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-stone-500">
                  {item.city && <span className="flex items-center gap-1"><MapPin size={12} />{item.city}</span>}
                  {item.budgetAmount !== null && <span className="font-black text-emerald-800">{item.budgetAmount.toLocaleString(lang === "fr" ? "fr-FR" : "en-US")} {item.currency}</span>}
                </span>
                <span className="mt-3 flex items-center gap-1 text-[11px] font-black text-emerald-900">{t("investment.readMore")} <ArrowRight size={12} className="transition group-hover:translate-x-0.5" /></span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export type HomePageProps = {
  userName: string;
  userVerified: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  location: string;
  onLocationChange: (value: string) => void;
  onSearch: () => void;
  aiSearching: boolean;
  filteredProducts: Product[];
  allProducts: Product[];
  favorites: number[];
  favoritesOnly: boolean;
  onToggleFavoritesOnly: () => void;
  onToggleFavorite: (id: number) => void;
  category: "Tous" | Category;
  onSelectCategory: (value: "Tous" | Category) => void;
  onClearFilters: () => void;
  onOpenProduct: (product: Product) => void;
  platformStats: PlatformStats;
  testimonials: Testimonial[];
  onPublish: () => void;
  onVideoPublish: () => void;
  onOpenMessages: () => void;
  onOpenBusinessSpace: () => void;
  onOpenListingById: (listingId: string) => void;
  onOpenBusinessProfile: (ownerId: string) => void;
  onShareBusiness?: (ownerId: string, name: string) => void;
  onRequestAuth: () => void;
};

// Page d'accueil : en-tête ECONOMIA → stories → bienvenue → actions → fil découverte
// → produits populaires → opportunités d'investissement → publications & actualités.
export function HomePage({
  userName,
  userVerified,
  query,
  onQueryChange,
  location,
  onLocationChange,
  onSearch,
  aiSearching,
  filteredProducts,
  allProducts,
  favorites,
  favoritesOnly,
  onToggleFavoritesOnly,
  onToggleFavorite,
  category,
  onSelectCategory,
  onClearFilters,
  onOpenProduct,
  platformStats,
  testimonials,
  onPublish,
  onVideoPublish,
  onOpenMessages,
  onOpenBusinessSpace,
  onOpenListingById,
  onOpenBusinessProfile,
  onShareBusiness,
  onRequestAuth,
}: HomePageProps) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [boostedIds, setBoostedIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    fetchActiveBoostIds().then(setBoostedIds).catch(() => undefined);
  }, []);
  // Contenus boostés (sponsorisés) en premier, ordre relatif conservé — façon pub Meta/TikTok
  const orderedProducts = useMemo(() => {
    if (!boostedIds.size) return filteredProducts;
    const isBoosted = (p: Product) => Boolean(p.databaseId && boostedIds.has(p.databaseId));
    return [...filteredProducts].sort((a, b) => Number(isBoosted(b)) - Number(isBoosted(a)));
  }, [filteredProducts, boostedIds]);

  return (
    <main>
        <section id="stories" className="border-b border-stone-200 bg-white pb-6 pt-[84px] sm:pt-[92px]">
          <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">{t("stories.kicker")}</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-emerald-950">{t("stories.title")}</h2>
              </div>
              <p className="hidden text-xs text-stone-400 sm:block">{t("stories.note")}</p>
            </div>
            <StoriesBar onOpenListing={onOpenListingById} onOpenBusiness={onOpenBusinessProfile} />
          </div>
        </section>

        {!userName ? (
        <section className="hero-section relative flex items-end overflow-hidden">
          <motion.img
            initial={{ scale: 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.6, ease: [0.2, 0.75, 0.2, 1] }}
            src={heroImage}
            alt={t("hero.alt")}
            className="absolute inset-0 h-full w-full object-cover object-[58%_center] sm:object-center"
            fetchPriority="high"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(5,44,32,.9)_0%,rgba(5,44,32,.7)_44%,rgba(5,44,32,.2)_76%),linear-gradient(0deg,rgba(3,30,22,.85)_0%,transparent_55%)]" />
          <div className="relative mx-auto w-full max-w-[1600px] px-4 pb-12 sm:px-6 sm:pb-16 md:px-8 lg:pb-20 xl:px-12 xl:pb-24">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.18 }}
              className="max-w-4xl"
            >
              <p className="mb-4 text-[11px] font-black uppercase tracking-[0.2em] text-lime-300 sm:mb-5 sm:text-sm sm:tracking-[0.24em]">
                {t("hero.kicker")}
              </p>
              <h1 className="font-display text-[clamp(3.35rem,14vw,8.5rem)] font-semibold leading-[0.82] tracking-[-0.065em] text-white sm:leading-[0.78]">
                Économia
              </h1>
              <p className="mt-5 max-w-2xl text-balance font-display text-[clamp(1.65rem,5vw,3.3rem)] font-medium leading-[1.06] tracking-[-0.035em] text-white sm:mt-7">
                {t("hero.tagline")}
              </p>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/75 min-[380px]:text-base min-[380px]:leading-7 sm:mt-5 sm:text-lg">
                {t("hero.sub")}
              </p>
            </motion.div>

            <motion.form
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.45 }}
              onSubmit={(event) => {
                event.preventDefault();
                void onSearch();
              }}
              className="mt-7 flex max-w-3xl flex-col gap-1.5 rounded-[1.2rem] bg-white p-2 shadow-2xl shadow-emerald-950/30 sm:mt-9 md:flex-row md:rounded-full"
            >
              <label className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5">
                <Search size={21} className="shrink-0 text-emerald-800" />
                <input
                  value={query}
                  onChange={(event) => onQueryChange(event.target.value)}
                  placeholder={t("hero.searchPlaceholder")}
                  className="w-full bg-transparent text-sm text-stone-800 outline-none placeholder:text-stone-400 sm:text-base"
                  aria-label={t("hero.searchAria")}
                />
              </label>
              <div className="hidden h-7 w-px self-center bg-stone-200 md:block" />
              <label className="flex items-center gap-2 border-t border-stone-100 px-4 py-2 md:w-44 md:border-t-0">
                <MapPin size={18} className="shrink-0 text-emerald-800" />
                <select
                  value={location}
                  onChange={(event) => onLocationChange(event.target.value)}
                  className="w-full appearance-none bg-transparent text-sm font-semibold text-stone-600 outline-none"
                  aria-label={t("hero.cityAria")}
                >
                  <option value="Toutes les villes">{t("city.all")}</option>
                  <option>Douala</option>
                  <option>Yaoundé</option>
                  <option>Bafoussam</option>
                  <option>Kribi</option>
                  <option>Buea</option>
                  <option value="À distance">{t("city.remote")}</option>
                </select>
                <ChevronDown size={15} className="text-stone-400" />
              </label>
              <button
                disabled={aiSearching}
                className="sheen min-h-12 rounded-xl bg-emerald-950 px-7 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60 md:rounded-full"
              >
                {aiSearching ? t("hero.analyzing") : t("hero.search")}
              </button>
            </motion.form>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.62 }}
              className="mt-5 flex flex-wrap items-center gap-2 sm:mt-7 sm:gap-3"
              aria-label="Garanties Économia"
            >
              {[
                { icon: ShieldCheck, label: "Trust Score public" },
                { icon: Lock, label: "Escrow protégé jusqu'à la livraison" },
                { icon: Sparkles, label: "Double Scan : IA + revue humaine" },
              ].map((chip, index) => (
                <span key={index} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-emerald-950/60 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-lime-200 backdrop-blur-md sm:text-[11px]">
                  <chip.icon size={13} className="text-lime-300" />
                  {chip.label}
                </span>
              ))}
              <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/50">
                <span className="live-dot inline-block h-2 w-2 rounded-full bg-lime-300" />
                Plateforme en direct · chiffres réels
              </span>
            </motion.div>
          </div>
        </section>
        ) : (
        <section className="relative overflow-hidden bg-[#eaf0e8] pb-12 pt-8 sm:pb-16 sm:pt-12">
          <div className="absolute -right-32 -top-36 h-96 w-96 rounded-full bg-lime-300/30 blur-3xl" />
          <div className="relative mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="grid gap-9 lg:grid-cols-[1fr_0.9fr] lg:items-end">
              <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-emerald-700">
                  <span>{t("member.kicker")}</span>
                  {userVerified && <span className="flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-[9px] text-white"><ShieldCheck size={12} /> {t("member.verified")}</span>}
                </div>
                <h1 className="mt-4 text-balance font-display text-5xl font-semibold leading-[0.95] tracking-[-0.045em] text-emerald-950 sm:text-6xl lg:text-7xl">
                  {t("member.hello", { name: userName.split(" ")[0] })}
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-7 text-stone-600 sm:text-lg">{t("member.tagline")}</p>
                <form
                  onSubmit={(event) => { event.preventDefault(); void onSearch(); }}
                  className="mt-7 flex max-w-2xl gap-2 rounded-2xl bg-white p-2 shadow-sm"
                >
                  <label className="flex min-w-0 flex-1 items-center gap-3 px-3"><Search size={19} className="text-emerald-700" /><input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={t("member.searchPlaceholder")} className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none" /></label>
                  <button disabled={aiSearching} className="rounded-xl bg-emerald-950 px-5 text-sm font-black text-white disabled:opacity-60"><span className="hidden min-[420px]:inline">{aiSearching ? t("hero.analyzing") : t("hero.search")}</span><Search className="min-[420px]:hidden" size={18} /></button>
                </form>
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                {[
                  { label: t("action.publish.label"), description: t("action.publish.desc"), icon: Plus, action: onPublish },
                  { label: t("action.story.label"), description: t("action.story.desc"), icon: Play, action: () => document.getElementById("stories")?.scrollIntoView({ behavior: "smooth", block: "start" }) },
                  { label: t("action.course.label"), description: t("action.course.desc"), icon: Film, action: onVideoPublish },
                  { label: t("action.messages.label"), description: t("action.messages.desc"), icon: MessageCircle, action: () => onOpenMessages() },
                  { label: t("action.mine.label"), description: t("action.mine.desc"), icon: Briefcase, action: () => onOpenBusinessSpace() },
                ].map((action) => {
                  const Icon = action.icon;
                  return <button key={action.label} onClick={action.action} className="group min-h-32 rounded-2xl border border-emerald-900/10 bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-emerald-800 transition group-hover:bg-lime-300"><Icon size={18} /></span><span className="mt-5 block text-sm font-black text-emerald-950">{action.label}</span><span className="mt-1 block text-[11px] text-stone-500">{action.description}</span></button>;
                })}
              </motion.div>
            </div>
          </div>
        </section>
        )}

        <section id="marketplace" className="scroll-mt-20 py-20 sm:py-28">
          <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-700">
                  {t("marketplace.kicker")}
                </p>
                <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold leading-tight tracking-[-0.04em] text-emerald-950 sm:text-5xl">
                  {favoritesOnly ? t("marketplace.favTitle") : t("marketplace.title")}
                </h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-stone-600">
                {t("marketplace.sub")}
              </p>
            </div>


            <div className="no-scrollbar mt-10 flex gap-2 overflow-x-auto pb-2">
              {categories.map((item) => {
                const Icon = item.name !== "Tous" ? categoryIcons[item.name] : null;
                const realCount = platformStats.categoryCounts[item.name];
                return (
                  <button
                    key={item.name}
                    type="button"
onClick={() => onSelectCategory(item.name)}
                    className={`group flex shrink-0 items-center gap-2 rounded-full border px-5 py-3 text-sm font-bold transition ${
                      category === item.name && !favoritesOnly
                        ? "border-emerald-950 bg-emerald-950 text-white"
                        : "border-stone-300 bg-transparent text-stone-600 hover:border-emerald-700 hover:text-emerald-800"
                    }`}
                    title={t(`catDesc.${item.name}`)}
                  >
                    {Icon && <Icon size={15} className="transition group-hover:-rotate-6" />}
                    {t(`cat.${item.name}`)}
                    {typeof realCount === "number" && realCount > 0 && (
                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${category === item.name && !favoritesOnly ? "bg-white/20" : "bg-stone-100 text-stone-500"}`}>{realCount}</span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onToggleFavoritesOnly}
                className={`ml-auto flex shrink-0 items-center gap-2 rounded-full border px-5 py-3 text-sm font-bold transition ${
                  favoritesOnly
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-stone-300 text-stone-600 hover:border-rose-200 hover:text-rose-600"
                }`}
              >
                <Heart size={16} fill={favoritesOnly ? "currentColor" : "none"} /> {t("marketplace.favorites")}
              </button>
            </div>

            {(query || location !== "Toutes les villes") && (
              <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-stone-500">
                <SlidersHorizontal size={16} />
                <span>{t("marketplace.results", { count: filteredProducts.length })}</span>
                <button
                  type="button"
onClick={onClearFilters}
                  className="font-bold text-emerald-800 hover:underline"
                >
                  {t("marketplace.clearFilters")}
                </button>
              </div>
            )}

            {filteredProducts.length > 0 ? (
              <div className="mt-8 grid gap-x-4 gap-y-10 sm:mt-10 sm:grid-cols-2 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-3 2xl:grid-cols-4">
                {orderedProducts.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={index}
                    favorite={favorites.includes(product.id)}
                    onFavorite={() => onToggleFavorite(product.id)}
                    onOpen={() => onOpenProduct(product)}
                    sponsored={Boolean(product.databaseId && boostedIds.has(product.databaseId))}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-12 border-y border-stone-200 py-20 text-center">
                <Search size={30} className="mx-auto text-stone-300" />
                <h3 className="mt-4 font-display text-2xl font-semibold text-emerald-950">{t("marketplace.noResultsTitle")}</h3>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-stone-500">
                  {t("marketplace.noResultsBody")}
                </p>
                <button
onClick={onClearFilters}
                  className="mt-5 text-sm font-bold text-emerald-800 hover:underline"
                >
                  {t("marketplace.seeAll")}
                </button>
              </div>
            )}
          </div>
        </section>

        <PopularProductsRail products={allProducts} onOpen={onOpenProduct} />

        <InvestmentOpportunities onSeeAll={() => navigate("/opportunites")} />


        <section className="pt-16 sm:pt-20">
          <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-700">{t("pubs.kicker")}</p>
                <h2 className="mt-2 max-w-2xl font-display text-3xl font-semibold tracking-[-0.03em] text-emerald-950 sm:text-4xl">{t("pubs.title")}</h2>
              </div>
              <p className="hidden max-w-[11rem] text-right text-[11px] font-semibold leading-4 text-stone-400 sm:block">{t("pubs.note")}</p>
            </div>
            <CommunityFeed onOpenBusiness={onOpenBusinessProfile} onShareBusiness={onShareBusiness} onPublish={onPublish} />
          </div>
        </section>

        <ActorsShowcase />

        <TestimonialsSection testimonials={testimonials} />

        <section className="bg-emerald-950 py-20 text-white sm:py-28">
          <div className="mx-auto grid max-w-[1600px] gap-9 px-4 sm:px-6 md:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-12 xl:px-12">
            <div className="relative overflow-hidden rounded-[1.75rem]">
              <img
                src="https://images.pexels.com/photos/31283908/pexels-photo-31283908.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1000&w=1200"
                alt={t("act.imgAlt")}
                className="aspect-[4/3] w-full object-cover lg:aspect-[4/5]"
              />
            </div>
            <motion.div
              initial={{ opacity: 0, x: 28 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.65 }}
              className="lg:pl-12"
            >
              <span className="text-xs font-black uppercase tracking-[0.22em] text-lime-300">{t("act.kicker")}</span>
              <h2 className="mt-5 max-w-xl font-display text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-6xl">
                {t("act.title")}
              </h2>
              <p className="mt-6 max-w-xl text-base leading-7 text-white/70 sm:text-lg">
                {t("act.body")}
              </p>
              <div className="mt-8 space-y-4">
                {[
                  t("act.li1"),
                  t("act.li2"),
                  t("act.li3"),
                ].map((item) => (
                  <div key={item} className="flex items-center gap-3 text-sm font-semibold text-white/90">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-lime-300 text-emerald-950">
                      <Check size={14} strokeWidth={3} />
                    </span>
                    {item}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={onPublish}
                className="mt-10 inline-flex items-center gap-2 rounded-full bg-lime-300 px-6 py-3.5 text-sm font-black text-emerald-950 transition hover:bg-lime-200"
              >
                {t("act.button")} <ArrowRight size={17} />
              </button>
            </motion.div>
          </div>
        </section>

        <section id="vision" className="scroll-mt-20 py-20 sm:py-28">
          <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="grid gap-10 border-b border-stone-300 pb-16 lg:grid-cols-[1fr_1.1fr] lg:items-end">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-700">{t("vision.kicker")}</p>
                <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.04em] text-emerald-950 sm:text-6xl">
                  {t("vision.title")}
                </h2>
              </div>
              <p className="max-w-2xl text-base leading-7 text-stone-600 sm:text-lg">
                {t("vision.body")}
              </p>
            </div>

            <div className="grid divide-y divide-stone-300 sm:grid-cols-2 sm:divide-x sm:[&>*:nth-child(odd)]:border-l-0 lg:grid-cols-5 lg:divide-y-0 lg:[&>*]:border-l lg:[&>*:first-child]:border-l-0">
              {[
                ["01", "Marketplace", t("vision.m1")],
                ["02", "Media", t("vision.m2")],
                ["03", "Academy", t("vision.m3")],
                ["04", "Community", t("vision.m4")],
                ["05", "Services", t("vision.m5")],
              ].map(([number, title, description], index) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.08 }}
                  className="px-0 py-7 sm:px-6 sm:first:pl-0 lg:py-10"
                >
                  <span className="font-display text-sm font-semibold text-emerald-600">{number}</span>
                  <h3 className="mt-6 font-display text-2xl font-semibold text-emerald-950">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-stone-500">{description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <PlatformStatsBanner stats={platformStats} />

        <JoinSplitCTA
          totalUsers={platformStats.totalUsers}
          onBuyerClick={onRequestAuth}
          onSellerClick={onRequestAuth}
        />
    </main>
  );
}
