import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, animate, useInView } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleUserRound,
  Copy,
  Eye,
  EyeOff,
  Flag,
  Film,
  Heart,
  Home,
  ImagePlus,
  LayoutDashboard,
  Leaf,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  PackageCheck,
  Play,
  Plus,
  Search,
  Send,
  Share2,
  Settings,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sprout,
  Star,
  Store,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
  WandSparkles,
  Wallet,
  Smartphone,
  X,
} from "lucide-react";
import { askEconomiaAssistant, getOrCreateConversation, loadConversationMessages, saveConversationMessage, verifyListingDraft, extractSearchCriteria, type AiMessage, type ListingVerification } from "./lib/ai";
import {
  startConversationForListing,
  fetchConversations,
  fetchMessages,
  sendMessageToConversation,
  markConversationRead,
  type ConversationSummary,
  type MessageRow,
} from "./lib/messages";
import { resolveCityCoordinates, jitterFromId } from "./lib/geo";
import LeafletMap from "./components/LeafletMap";
import visionTechLogo from "./assets/visiontech-logo.jpg";
import { StoriesBar } from "./components/Stories";
import { type Story, fetchAdminStories, adminUpdateStoryStatus } from "./lib/stories";
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  type NotificationRow,
} from "./lib/notifications";
import { supabase } from "./lib/supabase";
import {
  createOrder,
  fetchMyOrders,
  createManualPayment,
  claimManualPayment,
  confirmManualPayment,
  fetchManualPayments,
  fetchPlatformSettings,
  fetchAdminPayments,
  adminValidatePayment,
  adminRejectPayment,
  savePlatformSettings,
  manualPaymentStatusLabel,
  type ManualPayment,
  type AdminManualPayment,
  submitShipment,
  revealDeliveryCode,
  confirmDelivery,
  openDispute,
  escrowStatusLabel,
  fetchWallet,
  depositToWallet,
  withdrawFromWallet,
  walletTransactionLabel,
  fetchPublicProfile,
  submitReview,
  type DatabaseOrder,
  type WalletState,
  type WalletTransaction,
  type PublicProfile,
} from "./lib/orders";
import {
  createDatabaseListing,
  createEducationalVideo,
  createCertifiedUser,
  adminDeleteListing,
  adminDeleteVideo,
  adminUpdateListingStatus,
  adminUpdateVideoStatus,
  fetchEducationalVideoById,
  fetchEducationalVideos,
  fetchAdminEducationalVideos,
  fetchAdminListings,
  fetchVerificationRequests,
  getCurrentMember,
  fetchPublicListingById,
  fetchPublicListings,
  isSupabaseConfigured,
  signInWithEmail,
  signInAsAdmin,
  signUpWithEmail,
  signOutMember,
  requestProfessionalVerification,
  reviewVerificationRequest,
  uploadPublicImage,
  uploadVideoFile,
  type VerificationRequest,
  fetchPlatformStats,
  fetchFeaturedTestimonials,
  fetchMyBusiness,
  updateBusiness,
  fetchBusinessStats,
  updateBusinessImages,
  fetchBusinessPosts,
  createBusinessPost,
  deleteBusinessPost,
  fetchPostComments,
  addPostComment,
  uploadBusinessMedia,
  fetchBusinessDirectory,
  type PlatformStats,
  type Testimonial,
  type BusinessProfile,
  type BusinessStats,
  type BusinessPost,
  type BusinessPostComment,
  type DirectoryBusiness,
} from "./lib/database";

type Category = "Agriculture" | "Artisanat" | "Mode" | "Maison" | "Services";

type Product = {
  id: number;
  title: string;
  category: Category;
  price: number;
  unit?: string;
  location: string;
  seller: string;
  sellerId?: string;
  rating: number;
  reviews: number;
  image: string;
  verified: boolean;
  description: string;
  availability: string;
  status?: "Publié" | "En attente" | "Masqué";
  uploadFile?: File;
  databaseId?: string;
  trustScore?: number;
  badges?: string[];
};

type EducationalVideo = {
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

// Le type Notification local a été retiré : les notifications viennent désormais
// systématiquement de la table Supabase notifications (voir NotificationRow, lib/notifications.ts).

type Order = {
  id: number;
  productId: number;
  title: string;
  seller: string;
  amount: number;
  status: "Demande envoyée" | "Confirmée" | "Terminée";
  date: string;
};

type Report = {
  id: number;
  productId: number;
  productTitle: string;
  reason: string;
  reporter: string;
  date: string;
  status: "Ouvert" | "Résolu";
};

type AdminUser = {
  id: number;
  name: string;
  role: string;
  location: string;
  verified: boolean;
  status: "Actif" | "Suspendu";
  listings: number;
};

type ToastState = { message: string; tone: "success" | "neutral" } | null;

const heroImage =
  "https://images.pexels.com/photos/38786760/pexels-photo-38786760.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1200&w=2000";

const initialProducts: Product[] = [
  {
    id: 1,
    title: "Bananes plantain fraîches",
    category: "Agriculture",
    price: 12500,
    unit: "/ régime",
    location: "Douala",
    seller: "Ferme Mboa Vert",
    rating: 4.9,
    reviews: 38,
    image:
      "https://images.pexels.com/photos/31537314/pexels-photo-31537314.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
    verified: true,
    description:
      "Bananes plantain récoltées cette semaine, disponibles en quantité pour particuliers, restaurants et revendeurs.",
    availability: "En stock aujourd'hui",
  },
  {
    id: 2,
    title: "Fèves de cacao séchées",
    category: "Agriculture",
    price: 3200,
    unit: "/ kg",
    location: "Bafoussam",
    seller: "Coopérative Noun",
    rating: 4.8,
    reviews: 24,
    image:
      "https://images.pexels.com/photos/31283910/pexels-photo-31283910.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
    verified: true,
    description:
      "Cacao fermenté et séché selon des méthodes traditionnelles. Vente à partir de 10 kg et tarifs professionnels disponibles.",
    availability: "Disponible sous 48 h",
  },
  {
    id: 3,
    title: "Paniers tressés à la main",
    category: "Artisanat",
    price: 18000,
    location: "Yaoundé",
    seller: "Atelier Ndaa",
    rating: 4.9,
    reviews: 61,
    image:
      "https://images.pexels.com/photos/20164066/pexels-photo-20164066.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
    verified: true,
    description:
      "Lot de paniers décoratifs tressés à la main avec des fibres locales. Chaque pièce est unique et personnalisable.",
    availability: "5 pièces disponibles",
  },
  {
    id: 4,
    title: "Sac en cuir artisanal",
    category: "Mode",
    price: 27500,
    location: "Douala",
    seller: "Mansa Créations",
    rating: 4.7,
    reviews: 19,
    image:
      "https://images.pexels.com/photos/27680730/pexels-photo-27680730.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
    verified: false,
    description:
      "Sac en cuir réalisé en petite série par des artisans locaux. Finitions solides, format pratique et plusieurs couleurs disponibles.",
    availability: "Sur commande",
  },
  {
    id: 5,
    title: "Bureau en bois massif",
    category: "Maison",
    price: 95000,
    location: "Yaoundé",
    seller: "Bois & Savoir-faire",
    rating: 4.8,
    reviews: 14,
    image:
      "https://images.pexels.com/photos/11112745/pexels-photo-11112745.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
    verified: true,
    description:
      "Bureau compact fabriqué en bois massif local. Dimensions et teinte adaptables à votre espace de travail.",
    availability: "Fabrication en 7 jours",
  },
  {
    id: 6,
    title: "Identité visuelle pour PME",
    category: "Services",
    price: 45000,
    location: "À distance",
    seller: "Studio Kmer Design",
    rating: 4.9,
    reviews: 43,
    image:
      "https://images.pexels.com/photos/8475183/pexels-photo-8475183.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
    verified: true,
    description:
      "Un accompagnement clair pour créer votre logo, vos couleurs et vos premiers supports de communication professionnels.",
    availability: "Prochain créneau lundi",
  },
  {
    id: 7,
    title: "Panier de légumes de saison",
    category: "Agriculture",
    price: 8500,
    unit: "/ panier",
    location: "Kribi",
    seller: "Les Jardins d'Édéa",
    rating: 4.6,
    reviews: 27,
    image:
      "https://images.pexels.com/photos/868110/pexels-photo-868110.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
    verified: false,
    description:
      "Un assortiment généreux de légumes de saison cultivés localement et préparé le matin de votre commande.",
    availability: "Livraison vendredi",
  },
  {
    id: 8,
    title: "Chaise en bois personnalisée",
    category: "Maison",
    price: 38000,
    location: "Buea",
    seller: "Atelier Mount",
    rating: 4.8,
    reviews: 11,
    image:
      "https://images.pexels.com/photos/11112738/pexels-photo-11112738.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
    verified: true,
    description:
      "Chaise en bois façonnée et peinte à la main. Choisissez vos couleurs pour une pièce vraiment personnelle.",
    availability: "2 pièces disponibles",
  },
];

const initialEducationalVideos: EducationalVideo[] = [
  {
    id: 1,
    title: "Bien présenter son activité en ligne",
    description: "Les informations essentielles pour rendre votre profil clair, crédible et facile à contacter.",
    category: "Marketing",
    level: "Débutant",
    creator: "Économia Academy",
    videoUrl: "https://videos.pexels.com/video-files/10375458/10375458-hd_1920_1080_30fps.mp4",
    thumbnailUrl: "https://images.pexels.com/videos/10375458/afro-american-black-black-owned-business-10375458.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=720&w=1280",
    duration: 7,
    views: 1240,
    publishedAt: "Aujourd'hui",
    status: "Publié",
  },
  {
    id: 2,
    title: "Observer sa production pour mieux vendre",
    description: "Une introduction simple au suivi de la qualité et de la disponibilité d'une production agricole.",
    category: "Agriculture",
    level: "Tous niveaux",
    creator: "Coopérative Noun",
    videoUrl: "https://videos.pexels.com/video-files/6508503/6508503-uhd_3840_2160_24fps.mp4",
    thumbnailUrl: "https://images.pexels.com/videos/6508503/pexels-photo-6508503.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=720&w=1280",
    duration: 16,
    views: 836,
    publishedAt: "Hier",
    status: "Publié",
  },
  {
    id: 3,
    title: "Créer des relations professionnelles durables",
    description: "Comment écouter, expliquer sa valeur et entretenir une bonne relation avec ses clients et partenaires.",
    category: "Entrepreneuriat",
    level: "Débutant",
    creator: "Réseau Économia",
    videoUrl: "https://videos.pexels.com/video-files/9365371/9365371-hd_1920_1080_25fps.mp4",
    thumbnailUrl: "https://images.pexels.com/videos/9365371/pexels-photo-9365371.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=720&w=1280",
    duration: 22,
    views: 1922,
    publishedAt: "Il y a 3 jours",
    status: "Publié",
  },
];

const videoCategories = ["Toutes", "Entrepreneuriat", "Marketing", "Finance", "Agriculture", "Numérique", "Opportunités"] as const;

const formatDuration = (seconds: number) => {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const minutes = Math.floor(safeSeconds / 60);
  return `${minutes}:${String(safeSeconds % 60).padStart(2, "0")}`;
};

const initialReports: Report[] = [
  {
    id: 1,
    productId: 4,
    productTitle: "Sac en cuir artisanal",
    reason: "L'utilisateur demande une vérification des photos.",
    reporter: "Patrick M.",
    date: "Aujourd'hui, 09:24",
    status: "Ouvert",
  },
  {
    id: 2,
    productId: 7,
    productTitle: "Panier de légumes de saison",
    reason: "Le prix affiché ne correspondrait plus au prix annoncé.",
    reporter: "Aïcha N.",
    date: "Hier, 17:50",
    status: "Ouvert",
  },
];

const initialAdminUsers: AdminUser[] = [
  { id: 1, name: "Ferme Mboa Vert", role: "Producteur", location: "Douala", verified: true, status: "Actif", listings: 4 },
  { id: 2, name: "Atelier Ndaa", role: "Artisan", location: "Yaoundé", verified: true, status: "Actif", listings: 7 },
  { id: 3, name: "Mansa Créations", role: "Vendeur", location: "Douala", verified: false, status: "Actif", listings: 3 },
  { id: 4, name: "Les Jardins d'Édéa", role: "Producteur", location: "Kribi", verified: false, status: "Actif", listings: 2 },
  { id: 5, name: "Kamer Services", role: "Prestataire", location: "Buea", verified: false, status: "Suspendu", listings: 1 },
];

const categories: { name: "Tous" | Category; description: string }[] = [
  { name: "Tous", description: "Toutes les offres" },
  { name: "Agriculture", description: "Du producteur au client" },
  { name: "Artisanat", description: "Le savoir-faire local" },
  { name: "Mode", description: "Des créations singulières" },
  { name: "Maison", description: "Pour vos espaces" },
  { name: "Services", description: "Des talents à proximité" },
];

const categoryIcons: Record<string, LucideIcon> = {
  Agriculture: Sprout,
  Artisanat: Store,
  Mode: ShoppingCart,
  Maison: Home,
  Services: Briefcase,
};

const formatPrice = (value: number) =>
  new Intl.NumberFormat("fr-FR").format(value) + " FCFA";

function Logo({ light = false, compactOnMobile = false }: { light?: boolean; compactOnMobile?: boolean }) {
  return (
    <div className="flex items-center gap-2.5" aria-label="Économia">
      <span
        className={`grid h-9 w-9 place-items-center rounded-full ${
          light ? "bg-lime-300 text-emerald-950" : "bg-emerald-950 text-lime-300"
        }`}
      >
        <Leaf size={18} strokeWidth={2.4} />
      </span>
      <span
        className={`font-display text-[1.35rem] font-semibold tracking-[-0.04em] sm:text-[1.45rem] ${compactOnMobile ? "hidden min-[420px]:inline" : ""} ${
          light ? "text-white" : "text-emerald-950"
        }`}
      >
        Économia
      </span>
    </div>
  );
}

// créées par les triggers messages_notify_members / orders_notify_seller).
function NotificationsModal({ onClose, onChanged }: { onClose: () => void; onChanged: () => void }) {
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications()
      .then(setNotifications)
      .catch(() => setNotifications([]))
      .finally(() => setLoading(false));
  }, []);

  const iconFor = (kind: string) => {
    if (kind === "message") return MessageCircle;
    if (kind === "order") return PackageCheck;
    return Bell;
  };

  const readAll = async () => {
    setNotifications((current) => current.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
    await markAllNotificationsRead();
    onChanged();
  };

  return (
    <ModalShell onClose={onClose} label="Notifications">
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-6 min-[380px]:pt-10 sm:p-10">
        <div className="flex flex-col items-start gap-3 pr-10 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Votre activité</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-emerald-950">Notifications</h2>
          </div>
          {notifications.some((n) => !n.readAt) && (
            <button onClick={readAll} className="text-xs font-bold text-emerald-800 hover:underline">
              Tout marquer comme lu
            </button>
          )}
        </div>
        {loading ? (
          <div className="py-16 text-center"><LoaderCircle size={22} className="mx-auto animate-spin text-stone-400" /></div>
        ) : notifications.length === 0 ? (
          <p className="mt-10 text-center text-sm text-stone-500">Aucune notification pour l'instant.</p>
        ) : (
          <div className="mt-7 divide-y divide-stone-200">
            {notifications.map((notification) => {
              const Icon = iconFor(notification.kind);
              const isUnread = !notification.readAt;
              return (
                <div key={notification.id} className="flex gap-4 py-5 first:pt-0">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${isUnread ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-500"}`}>
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-stone-900">{notification.title}</p>
                      {isUnread && <span className="h-2 w-2 rounded-full bg-lime-500" />}
                    </div>
                    <p className="mt-1 text-sm leading-6 text-stone-600">{notification.body}</p>
                    <p className="mt-1 text-xs text-stone-400">
                      {new Date(notification.createdAt).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

// Porte-monnaie Ecocash : solde, dépôt et retrait simulés.
function WalletPanel() {
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"deposit" | "withdraw" | null>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const refresh = () => {
    setLoading(true);
    fetchWallet()
      .then((result) => {
        if (result) { setWallet(result.wallet); setTransactions(result.transactions); }
      })
      .catch((error) => setErrorMessage(error instanceof Error ? error.message : "Erreur de chargement."))
      .finally(() => setLoading(false));
  };

  useEffect(() => { refresh(); }, []);

  if (!isSupabaseConfigured) return null;

  const submit = async () => {
    const value = Number(amount);
    if (!value || value <= 0) { setErrorMessage("Entrez un montant valide."); return; }
    setBusy(true);
    setErrorMessage("");
    try {
      if (mode === "deposit") await depositToWallet(value);
      else await withdrawFromWallet(value);
      setAmount("");
      setMode(null);
      refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Opération impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-700">Porte-monnaie Ecocash</p>
      <div className="mt-3 rounded-2xl bg-emerald-950 p-6 text-white">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-lime-300">Solde disponible</p>
        {loading ? (
          <LoaderCircle size={20} className="mt-3 animate-spin text-white/60" />
        ) : (
          <p className="mt-2 font-display text-4xl font-semibold">{formatPrice(wallet?.balance ?? 0)}</p>
        )}
        <p className="mt-2 text-[11px] text-white/50">Simulation — aucun vrai virement Mobile Money pour l'instant.</p>
        <div className="mt-5 flex gap-2">
          <button onClick={() => { setMode("deposit"); setErrorMessage(""); }} className="flex-1 rounded-full bg-lime-300 px-4 py-2.5 text-xs font-black text-emerald-950">Déposer</button>
          <button onClick={() => { setMode("withdraw"); setErrorMessage(""); }} className="flex-1 rounded-full border border-white/25 px-4 py-2.5 text-xs font-black text-white">Retirer</button>
        </div>

        {mode && (
          <div className="mt-4 border-t border-white/15 pt-4">
            <label className="block text-xs font-bold text-white/70">
              Montant à {mode === "deposit" ? "déposer" : "retirer"} (XAF)
              <input
                type="number"
                min={100}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Ex. 10000"
                className="mt-2 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/40 focus:border-lime-300"
              />
            </label>
            {errorMessage && <p className="mt-2 text-xs font-bold text-rose-300">{errorMessage}</p>}
            <div className="mt-3 flex gap-2">
              <button disabled={busy} onClick={submit} className="flex items-center gap-2 rounded-full bg-lime-300 px-5 py-2.5 text-xs font-black text-emerald-950 disabled:opacity-50">
                {busy && <LoaderCircle size={14} className="animate-spin" />} Confirmer
              </button>
              <button onClick={() => { setMode(null); setAmount(""); setErrorMessage(""); }} className="rounded-full px-5 py-2.5 text-xs font-bold text-white/60">Annuler</button>
            </div>
          </div>
        )}
      </div>

      {transactions.length > 0 && (
        <div className="mt-4 divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
          {transactions.map((transaction) => (
            <div key={transaction.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-bold text-stone-800">{walletTransactionLabel[transaction.type]}</p>
                <p className="text-[11px] text-stone-400">{new Date(transaction.createdAt).toLocaleString("fr-FR")}</p>
              </div>
              <p className={`text-sm font-black ${["deposit", "order_refund", "order_release"].includes(transaction.type) ? "text-emerald-700" : "text-rose-700"}`}>
                {["deposit", "order_refund", "order_release"].includes(transaction.type) ? "+" : "-"}{formatPrice(transaction.amount)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Un badge coloré selon le statut du séquestre (vert = ok, orange = en cours, rouge = litige).
function EscrowBadge({ status }: { status: string }) {
  const info = escrowStatusLabel[status] ?? { label: status, tone: "neutral" as const };
  const toneClass = {
    neutral: "bg-stone-100 text-stone-600",
    warning: "bg-amber-100 text-amber-800",
    success: "bg-emerald-100 text-emerald-800",
    danger: "bg-rose-100 text-rose-800",
  }[info.tone];
  return <span className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-[11px] font-black ${toneClass}`}>{info.label}</span>;
}

// Avancement de la simulation de livraison selon le statut réel du séquestre.
// Ce n'est jamais un vrai suivi GPS : juste une position interpolée entre le point de
// départ (annonce/vendeur) et la ville déclarée de l'acheteur, cohérente avec le statut.
const DELIVERY_PROGRESS: Record<string, number> = {
  escrowed: 0.08,
  seller_processing: 0.15,
  shipped: 0.3,
  in_transit: 0.65,
  delivery_pending_confirmation: 0.9,
  delivered: 1,
  protection_period: 1,
  release_pending: 1,
  released: 1,
};

// Carte de suivi (simulation visuelle) : n'apparaît que si les deux villes utilisées
// (départ et destination) sont réellement reconnues — jamais de position inventée.
function DeliveryTrackingMap({ order }: { order: DatabaseOrder }) {
  const progress = DELIVERY_PROGRESS[order.escrowStatus];
  if (progress === undefined) return null;

  const origin = resolveCityCoordinates(order.listingCity || order.sellerCity);
  const destination = resolveCityCoordinates(order.buyerCity);
  if (!origin || !destination) return null;

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-stone-200">
      <LeafletMap
        height={180}
        path={{
          from: origin,
          to: destination,
          progress,
          color: "#08735b",
          fromLabel: order.listingCity || order.sellerCity || "Départ",
          toLabel: order.buyerCity || "Destination",
        }}
      />
      <p className="bg-stone-50 px-3 py-1.5 text-[10px] font-semibold text-stone-400">
        Simulation visuelle du trajet — pas un suivi GPS en temps réel.
      </p>
    </div>
  );
}

// Panneau des VRAIES commandes (Supabase), avec les actions séquestre :
// expédition (vendeur), confirmation par code (acheteur), ouverture de litige (les deux).
function RealOrdersPanel({ role, onCountChange }: { role: "buyer" | "seller"; onCountChange?: (count: number) => void }) {
  const [orders, setOrders] = useState<DatabaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [openForm, setOpenForm] = useState<{ orderId: string; kind: "shipment" | "confirm" | "dispute" | "review" } | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [shipmentDraft, setShipmentDraft] = useState({ carrier: "", trackingNumber: "", agency: "" });
  const [deliveryCodeDraft, setDeliveryCodeDraft] = useState("");
  const [disputeDraft, setDisputeDraft] = useState({ reason: "", description: "" });
  const [revealedCode, setRevealedCode] = useState<{ orderId: string; code: string } | null>(null);
  const [reviewDraft, setReviewDraft] = useState({ rating: 5, comment: "" });
  const [payments, setPayments] = useState<Map<string, ManualPayment>>(new Map());
  const [paymentModal, setPaymentModal] = useState<{ orderId: string; payment: ManualPayment | null } | null>(null);

  const refresh = () => {
    setLoading(true);
    fetchMyOrders(role)
      .then(async (result) => {
        setOrders(result);
        onCountChange?.(result.length);
        const map = await fetchManualPayments(result.map((order) => order.id)).catch(() => new Map<string, ManualPayment>());
        setPayments(map);
      })
      .catch((error) => setErrorMessage(error instanceof Error ? error.message : "Erreur de chargement."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  if (!isSupabaseConfigured) return null;
  if (loading) return <div className="py-10 text-center text-sm text-stone-400"><LoaderCircle size={18} className="mx-auto animate-spin" /></div>;
  if (!orders.length) return null;

  const runAction = async (orderId: string, action: () => Promise<unknown>) => {
    setBusyOrderId(orderId);
    setErrorMessage("");
    try {
      await action();
      refresh();
      setOpenForm(null);
      setDeliveryCodeDraft("");
      setDisputeDraft({ reason: "", description: "" });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Une erreur est survenue.");
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="mt-8">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-700">
        {role === "buyer" ? "Mes commandes (paiement sécurisé)" : "Mes ventes (paiement sécurisé)"}
      </p>
      {errorMessage && <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{errorMessage}</p>}
      <div className="mt-3 space-y-3">
        {orders.map((order) => {
          const busy = busyOrderId === order.id;
          return (
            <div key={order.id} className="rounded-2xl border border-stone-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-stone-900">{order.listingTitle}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {order.orderNumber} · {role === "buyer" ? "Vendeur" : "Acheteur"} : {order.otherPartyName}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-black text-emerald-950">{formatPrice(order.totalAmount)}</p>
                  <EscrowBadge status={order.escrowStatus} />
                </div>
              </div>

              {order.protectionPeriodEndsAt && order.escrowStatus === "protection_period" && (
                <p className="mt-2 text-[11px] font-semibold text-emerald-700">
                  Protection jusqu'au {new Date(order.protectionPeriodEndsAt).toLocaleString("fr-FR")}
                </p>
              )}

              <DeliveryTrackingMap order={order} />

              {(() => {
                const payment = payments.get(order.id);
                return (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {payment && (
                      <span className="flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-2 font-mono text-[10px] font-black tracking-wider text-stone-500">
                        <Smartphone size={12} /> {payment.reference}
                      </span>
                    )}
                    {role === "buyer" && !payment && (
                      <button onClick={() => setPaymentModal({ orderId: order.id, payment: null })} className="flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-2 text-[11px] font-black text-emerald-950">
                        <Smartphone size={12} /> Payer par Mobile Money
                      </button>
                    )}
                    {role === "buyer" && payment && (payment.status === "awaiting_payment" || payment.status === "rejected") && (
                      <button onClick={() => setPaymentModal({ orderId: order.id, payment })} className="flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-2 text-[11px] font-black text-emerald-950">
                        <Smartphone size={12} /> {payment.status === "rejected" ? "Paiement rejeté — réessayer" : "Finaliser le paiement MoMo"}
                      </button>
                    )}
                    {role === "buyer" && payment?.status === "claimed_paid" && (
                      <span className="flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-[11px] font-black text-sky-800">
                        <LoaderCircle size={12} className="animate-spin" /> Paiement déclaré — en attente du vendeur
                      </span>
                    )}
                    {role === "seller" && payment?.status === "claimed_paid" && (
                      <button disabled={busy} onClick={() => runAction(order.id, () => confirmManualPayment(payment.id))} className="flex items-center gap-1.5 rounded-full bg-emerald-950 px-4 py-2 text-[11px] font-black text-white disabled:opacity-50">
                        {busy ? <LoaderCircle size={12} className="animate-spin" /> : <Check size={12} />} J'ai reçu le paiement MoMo
                      </button>
                    )}
                    {role === "seller" && payment?.status === "awaiting_payment" && (
                      <span className="flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-[11px] font-black text-amber-800">
                        En attente de paiement acheteur
                      </span>
                    )}
                    {payment?.status === "seller_confirmed" && (
                      <span className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-[11px] font-black text-emerald-800">
                        <CheckCircle2 size={12} /> Paiement confirmé
                      </span>
                    )}
                  </div>
                );
              })()}

              <div className="mt-3 flex flex-wrap gap-2">
                {/* VENDEUR : ajouter les infos d'expédition */}
                {role === "seller" && order.escrowStatus === "escrowed" && (
                  <button
                    onClick={() => setOpenForm({ orderId: order.id, kind: "shipment" })}
                    className="rounded-full bg-emerald-950 px-4 py-2 text-xs font-black text-white"
                  >
                    Ajouter les infos d'expédition
                  </button>
                )}

                {/* ACHETEUR : voir le code de réception */}
                {role === "buyer" && order.escrowStatus === "shipped" && (
                  <button
                    disabled={busy}
                    onClick={() => runAction(order.id, () => revealDeliveryCode(order.id).then((res) => setRevealedCode({ orderId: order.id, code: res.code })))}
                    className="rounded-full border border-emerald-700 px-4 py-2 text-xs font-black text-emerald-800 disabled:opacity-50"
                  >
                    Voir mon code de réception
                  </button>
                )}
                {revealedCode?.orderId === order.id && (
                  <span className="rounded-full bg-lime-100 px-4 py-2 text-xs font-black text-emerald-900">Code : {revealedCode.code}</span>
                )}

                {/* ACHETEUR : confirmer la réception */}
                {role === "buyer" && order.escrowStatus === "shipped" && (
                  <button
                    onClick={() => setOpenForm({ orderId: order.id, kind: "confirm" })}
                    className="rounded-full bg-emerald-950 px-4 py-2 text-xs font-black text-white"
                  >
                    Confirmer la réception
                  </button>
                )}

                {/* LES DEUX : ouvrir un litige pendant la fenêtre valide */}
                {["shipped", "protection_period"].includes(order.escrowStatus) && (
                  <button
                    onClick={() => setOpenForm({ orderId: order.id, kind: "dispute" })}
                    className="rounded-full border border-rose-300 px-4 py-2 text-xs font-black text-rose-700"
                  >
                    Ouvrir un litige
                  </button>
                )}

                {/* ACHETEUR : laisser un avis une fois la commande terminée */}
                {role === "buyer" && order.status === "completed" && !order.hasReview && (
                  <button
                    onClick={() => setOpenForm({ orderId: order.id, kind: "review" })}
                    className="flex items-center gap-1.5 rounded-full border border-amber-300 px-4 py-2 text-xs font-black text-amber-700"
                  >
                    <Star size={13} /> Laisser un avis
                  </button>
                )}
                {role === "buyer" && order.hasReview && (
                  <span className="flex items-center gap-1.5 rounded-full bg-amber-50 px-4 py-2 text-xs font-black text-amber-700">
                    <Star size={13} fill="currentColor" /> Avis envoyé
                  </span>
                )}
              </div>

              {/* Formulaire expédition */}
              {openForm?.orderId === order.id && openForm.kind === "shipment" && (
                <div className="mt-4 space-y-2 border-t border-stone-200 pt-4">
                  <input value={shipmentDraft.carrier} onChange={(e) => setShipmentDraft((d) => ({ ...d, carrier: e.target.value }))} placeholder="Transporteur" className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
                  <input value={shipmentDraft.trackingNumber} onChange={(e) => setShipmentDraft((d) => ({ ...d, trackingNumber: e.target.value }))} placeholder="Numéro de suivi" className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
                  <input value={shipmentDraft.agency} onChange={(e) => setShipmentDraft((d) => ({ ...d, agency: e.target.value }))} placeholder="Agence / point d'expédition" className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
                  <div className="flex gap-2">
                    <button
                      disabled={busy}
                      onClick={() => runAction(order.id, () => submitShipment(order.id, shipmentDraft))}
                      className="flex items-center gap-2 rounded-full bg-emerald-950 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
                    >
                      {busy && <LoaderCircle size={14} className="animate-spin" />} Confirmer l'expédition
                    </button>
                    <button onClick={() => setOpenForm(null)} className="rounded-full px-4 py-2 text-xs font-bold text-stone-500">Annuler</button>
                  </div>
                </div>
              )}

              {/* Formulaire confirmation de réception */}
              {openForm?.orderId === order.id && openForm.kind === "confirm" && (
                <div className="mt-4 space-y-2 border-t border-stone-200 pt-4">
                  <input value={deliveryCodeDraft} onChange={(e) => setDeliveryCodeDraft(e.target.value)} placeholder="Code de réception (6 chiffres)" className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
                  <div className="flex gap-2">
                    <button
                      disabled={busy || deliveryCodeDraft.length < 4}
                      onClick={() => runAction(order.id, () => confirmDelivery(order.id, deliveryCodeDraft))}
                      className="flex items-center gap-2 rounded-full bg-emerald-950 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
                    >
                      {busy && <LoaderCircle size={14} className="animate-spin" />} Confirmer
                    </button>
                    <button onClick={() => setOpenForm(null)} className="rounded-full px-4 py-2 text-xs font-bold text-stone-500">Annuler</button>
                  </div>
                </div>
              )}

              {/* Formulaire litige */}
              {openForm?.orderId === order.id && openForm.kind === "dispute" && (
                <div className="mt-4 space-y-2 border-t border-stone-200 pt-4">
                  <input value={disputeDraft.reason} onChange={(e) => setDisputeDraft((d) => ({ ...d, reason: e.target.value }))} placeholder="Motif (ex: produit différent)" className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
                  <textarea value={disputeDraft.description} onChange={(e) => setDisputeDraft((d) => ({ ...d, description: e.target.value }))} placeholder="Décrivez précisément le problème" rows={3} className="w-full resize-none rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
                  <div className="flex gap-2">
                    <button
                      disabled={busy || disputeDraft.reason.length < 3}
                      onClick={() => runAction(order.id, () => openDispute(order.id, disputeDraft.reason, disputeDraft.description))}
                      className="flex items-center gap-2 rounded-full bg-rose-700 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
                    >
                      {busy && <LoaderCircle size={14} className="animate-spin" />} Ouvrir le litige
                    </button>
                    <button onClick={() => setOpenForm(null)} className="rounded-full px-4 py-2 text-xs font-bold text-stone-500">Annuler</button>
                  </div>
                </div>
              )}

              {/* Formulaire d'avis */}
              {openForm?.orderId === order.id && openForm.kind === "review" && (
                <div className="mt-4 space-y-3 border-t border-stone-200 pt-4">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button key={value} type="button" onClick={() => setReviewDraft((d) => ({ ...d, rating: value }))} aria-label={`${value} étoile(s)`}>
                        <Star size={22} fill={value <= reviewDraft.rating ? "currentColor" : "none"} className={value <= reviewDraft.rating ? "text-amber-500" : "text-stone-300"} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={reviewDraft.comment}
                    onChange={(e) => setReviewDraft((d) => ({ ...d, comment: e.target.value }))}
                    placeholder="Décrivez votre expérience avec ce vendeur (facultatif)"
                    rows={3}
                    className="w-full resize-none rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700"
                  />
                  <div className="flex gap-2">
                    <button
                      disabled={busy}
                      onClick={() => runAction(order.id, () => submitReview({ orderId: order.id, sellerId: order.sellerId, listingId: order.listingId, rating: reviewDraft.rating, comment: reviewDraft.comment }).then(() => setReviewDraft({ rating: 5, comment: "" })))}
                      className="flex items-center gap-2 rounded-full bg-emerald-950 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
                    >
                      {busy && <LoaderCircle size={14} className="animate-spin" />} Envoyer l'avis
                    </button>
                    <button onClick={() => setOpenForm(null)} className="rounded-full px-4 py-2 text-xs font-bold text-stone-500">Annuler</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {paymentModal && (
        <ManualPaymentModal
          orderId={paymentModal.orderId}
          initialPayment={paymentModal.payment}
          onClose={() => setPaymentModal(null)}
          onChanged={() => { setPaymentModal(null); refresh(); }}
        />
      )}
    </div>
  );
}

// Paiement Mobile Money semi-manuel (pré-financement) : affichage des consignes,
// déclaration de paiement par l'acheteur. AUCUN argent ne transite par Économia —
// le vendeur vérifie son compte MoMo et confirme lui-même la réception.
function ManualPaymentModal({
  orderId,
  initialPayment,
  onClose,
  onChanged,
}: {
  orderId: string;
  initialPayment: ManualPayment | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [payment, setPayment] = useState<ManualPayment | null>(initialPayment);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [claimDraft, setClaimDraft] = useState({ senderName: "", senderPhone: "", note: "" });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPlatformSettings()
      .then((result) => { if (!cancelled) setSettings(result); })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const createPayment = async (method: ManualPayment["method"]) => {
    setBusy(true);
    setErrorMessage("");
    try {
      const created = await createManualPayment({ orderId, method });
      setPayment(created);
      onChanged();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Création du paiement impossible.");
    } finally {
      setBusy(false);
    }
  };

  const submitClaim = async () => {
    if (!payment) return;
    setBusy(true);
    setErrorMessage("");
    try {
      await claimManualPayment(payment.id, claimDraft);
      setPayment({ ...payment, status: "claimed_paid", senderName: claimDraft.senderName || null, senderPhone: claimDraft.senderPhone || null });
      onChanged();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Déclaration impossible.");
    } finally {
      setBusy(false);
    }
  };

  const copyReference = async () => {
    if (!payment) return;
    try {
      await navigator.clipboard.writeText(payment.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const momoNumber = payment?.method === "orange_money" ? settings.momo_orange_number : settings.momo_mtn_number;
  const momoLabel = payment?.method === "orange_money" ? "Orange Money" : "MTN Mobile Money";

  return (
    <ModalShell onClose={onClose} label="Paiement Mobile Money">
      <div className="p-6 pt-12 sm:p-8">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Paiement sécurisé</p>
        <h2 className="mt-2 font-display text-2xl font-semibold text-emerald-950">Réglez par Mobile Money</h2>
        <p className="mt-1 text-xs leading-5 text-stone-500">Économia n'encaisse pas l'argent : vous payez le vendeur directement sur son compte MoMo, avec une référence unique pour tracer le paiement.</p>

        {errorMessage && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{errorMessage}</p>}

        {/* ÉTAPE 1 — choix du moyen de paiement */}
        {!payment && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {([
              { method: "mtn_momo" as const, label: "MTN Mobile Money", number: settings.momo_mtn_number },
              { method: "orange_money" as const, label: "Orange Money", number: settings.momo_orange_number },
            ]).map((option) => (
              <button
                key={option.method}
                disabled={busy || loading}
                onClick={() => void createPayment(option.method)}
                className="rounded-2xl border border-stone-200 bg-white p-5 text-left transition hover:border-emerald-400 hover:shadow-md disabled:opacity-50"
              >
                <Smartphone size={22} className="text-emerald-800" />
                <p className="mt-3 font-black text-stone-900">{option.label}</p>
                <p className="mt-1 text-xs font-semibold text-stone-500">{option.number || "Numéro en cours de configuration par l'administration"}</p>
              </button>
            ))}
          </div>
        )}

        {/* ÉTAPE 2 — instructions + déclaration */}
        {payment && (payment.status === "awaiting_payment" || payment.status === "rejected") && (
          <div className="mt-6">
            {payment.status === "rejected" && payment.rejectedReason && (
              <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">Paiement rejeté : {payment.rejectedReason}. Vous pouvez à nouveau déclarer le règlement.</p>
            )}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">Référence à indiquer (motif)</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="font-mono text-2xl font-black tracking-widest text-emerald-950">{payment.reference}</span>
                <button onClick={() => void copyReference()} className="flex items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-black text-emerald-800">
                  {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? "Copiée !" : "Copier"}
                </button>
              </div>
              <div className="mt-4 space-y-1.5 text-sm text-emerald-950">
                <p><span className="font-bold">Montant exact :</span> {formatPrice(payment.amount)}</p>
                <p><span className="font-bold">Vers :</span> {momoLabel} · {momoNumber || "numéro en cours de configuration"}</p>
                {settings.momo_payment_name && <p><span className="font-bold">Au nom de :</span> {settings.momo_payment_name}</p>}
              </div>
              {settings.momo_instructions && <p className="mt-3 border-t border-emerald-200 pt-3 text-xs leading-5 text-emerald-900">{settings.momo_instructions}</p>}
            </div>

            <p className="mt-5 text-xs font-black uppercase tracking-[0.16em] text-stone-500">Une fois le MoMo envoyé</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <input value={claimDraft.senderName} onChange={(e) => setClaimDraft((d) => ({ ...d, senderName: e.target.value }))} placeholder="Nom utilisé sur le compte MoMo" className="rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-emerald-700" />
              <input value={claimDraft.senderPhone} onChange={(e) => setClaimDraft((d) => ({ ...d, senderPhone: e.target.value }))} placeholder="Numéro MoMo utilisé" className="rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-emerald-700" />
            </div>
            <input value={claimDraft.note} onChange={(e) => setClaimDraft((d) => ({ ...d, note: e.target.value }))} placeholder="Note pour le vendeur (facultatif)" className="mt-3 w-full rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none focus:border-emerald-700" />
            <button disabled={busy} onClick={() => void submitClaim()} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 text-sm font-black text-white disabled:opacity-50">
              {busy && <LoaderCircle size={16} className="animate-spin" />} J'ai payé — déclarer le paiement
            </button>
          </div>
        )}

        {/* ÉTAPE 3 — en attente du vendeur */}
        {payment && payment.status === "claimed_paid" && (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center">
            <LoaderCircle size={22} className="mx-auto animate-spin text-amber-600" />
            <p className="mt-3 font-black text-amber-900">Paiement déclaré — en attente du vendeur</p>
            <p className="mt-1 text-xs leading-5 text-amber-800">Référence {payment.reference}. Le vendeur doit confirmer la réception sur son compte {momoLabel}. Vous recevrez une notification dès confirmation — puis vous pourrez laisser un avis.</p>
          </div>
        )}

        {/* ÉTAPE 4 — confirmé */}
        {payment && payment.status === "seller_confirmed" && (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <CheckCircle2 size={26} className="mx-auto text-emerald-700" />
            <p className="mt-3 font-black text-emerald-900">Paiement confirmé</p>
            <p className="mt-1 text-xs leading-5 text-emerald-800">Référence {payment.reference}. La commande est terminée — merci de votre confiance !</p>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

// Supervision admin des paiements MoMo semi-manuels : réglages des numéros marchands
// + liste des déclarations avec validation / rejet motivé.
function AdminPaymentsPanel() {
  const [payments, setPayments] = useState<AdminManualPayment[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const refresh = () => {
    setLoading(true);
    setErrorMessage("");
    Promise.all([fetchAdminPayments(), fetchPlatformSettings()])
      .then(([adminPayments, platformSettings]) => { setPayments(adminPayments); setSettings(platformSettings); })
      .catch((error) => setErrorMessage(error instanceof Error ? error.message : "Chargement impossible."))
      .finally(() => setLoading(false));
  };

  useEffect(() => { refresh(); }, []);

  const validate = async (paymentId: string) => {
    setBusyId(paymentId);
    try {
      await adminValidatePayment(paymentId);
      refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Validation impossible.");
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (paymentId: string) => {
    if (!rejectReason.trim()) return;
    setBusyId(paymentId);
    try {
      await adminRejectPayment(paymentId, rejectReason);
      setRejectingId(null);
      setRejectReason("");
      refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Rejet impossible.");
    } finally {
      setBusyId(null);
    }
  };

  const saveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    setSettingsBusy(true);
    setSettingsSaved(false);
    try {
      await savePlatformSettings({
        momo_mtn_number: settings.momo_mtn_number ?? "",
        momo_orange_number: settings.momo_orange_number ?? "",
        momo_payment_name: settings.momo_payment_name ?? "",
        momo_instructions: settings.momo_instructions ?? "",
      });
      setSettingsSaved(true);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Enregistrement impossible.");
    } finally {
      setSettingsBusy(false);
    }
  };

  const stats = {
    awaiting: payments.filter((p) => p.status === "awaiting_payment").length,
    claimed: payments.filter((p) => p.status === "claimed_paid").length,
    confirmed: payments.filter((p) => p.status === "seller_confirmed").length,
    rejected: payments.filter((p) => p.status === "rejected").length,
    volume: payments.filter((p) => p.status === "seller_confirmed").reduce((sum, p) => sum + p.amount, 0),
  };

  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Contrôle financier</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Paiements Mobile Money</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">Paiement semi-manuel : l'acheteur règle hors application avec une référence unique ECON-…, le vendeur confirme la réception, vous supervisez. Aucun fonds ne transite par la plateforme à ce stade.</p>

      {errorMessage && <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{errorMessage}</p>}

      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        {[
          { label: "En attente", value: stats.awaiting },
          { label: "Déclarés", value: stats.claimed },
          { label: "Confirmés", value: stats.confirmed },
          { label: "Rejetés", value: stats.rejected },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="text-2xl font-black text-emerald-950">{item.value}</p>
            <p className="mt-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">{item.label}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50 px-5 py-3 text-sm font-bold text-emerald-900">Volume confirmé : {formatPrice(stats.volume)} <span className="font-medium text-emerald-700">(hors plateforme — indication déclarative)</span></p>

      <form onSubmit={(event) => void saveSettings(event)} className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-emerald-950">Numéros marchands</h2>
          <span className="text-[10px] font-black uppercase tracking-[0.16em] text-stone-400">Visibles par les acheteurs</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-stone-600">Numéro MTN Mobile Money<input value={settings.momo_mtn_number ?? ""} onChange={(e) => setSettings((s) => ({ ...s, momo_mtn_number: e.target.value }))} placeholder="Ex: 67 12 34 56 78" className="mt-1.5 w-full rounded-xl border border-stone-200 px-4 py-3 text-sm font-normal outline-none focus:border-emerald-700" /></label>
          <label className="text-xs font-bold text-stone-600">Numéro Orange Money<input value={settings.momo_orange_number ?? ""} onChange={(e) => setSettings((s) => ({ ...s, momo_orange_number: e.target.value }))} placeholder="Ex: 69 12 34 56 78" className="mt-1.5 w-full rounded-xl border border-stone-200 px-4 py-3 text-sm font-normal outline-none focus:border-emerald-700" /></label>
          <label className="text-xs font-bold text-stone-600 sm:col-span-2">Nom affiché côté MoMo<input value={settings.momo_payment_name ?? ""} onChange={(e) => setSettings((s) => ({ ...s, momo_payment_name: e.target.value }))} placeholder="Ex: Économia SARL" className="mt-1.5 w-full rounded-xl border border-stone-200 px-4 py-3 text-sm font-normal outline-none focus:border-emerald-700" /></label>
          <label className="text-xs font-bold text-stone-600 sm:col-span-2">Consignes acheteur<textarea value={settings.momo_instructions ?? ""} onChange={(e) => setSettings((s) => ({ ...s, momo_instructions: e.target.value }))} rows={2} className="mt-1.5 w-full resize-none rounded-xl border border-stone-200 px-4 py-3 text-sm font-normal outline-none focus:border-emerald-700" /></label>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button disabled={settingsBusy} className="flex min-h-11 items-center gap-2 rounded-xl bg-emerald-950 px-5 text-xs font-black text-white disabled:opacity-50">{settingsBusy && <LoaderCircle size={14} className="animate-spin" />} Enregistrer les réglages</button>
          {settingsSaved && <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700"><Check size={13} /> Enregistré</span>}
        </div>
      </form>

      <div className="mt-6 space-y-3">
        <h2 className="font-display text-xl font-semibold text-emerald-950">Déclarations récentes</h2>
        {loading ? (
          <div className="py-8 text-center"><LoaderCircle size={18} className="mx-auto animate-spin text-stone-400" /></div>
        ) : payments.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white py-12 text-center text-sm text-stone-500">Aucune déclaration de paiement pour l'instant.</div>
        ) : payments.map((payment) => {
          const status = manualPaymentStatusLabel[payment.status];
          return (
            <div key={payment.id} className="rounded-2xl border border-stone-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-black tracking-wider text-emerald-950">{payment.reference} <span className="font-sans font-bold text-stone-400">· {payment.orderNumber}</span></p>
                  <p className="mt-1 text-xs text-stone-500">{payment.listingTitle} · {payment.buyerName} → {payment.sellerName} · {payment.method === "orange_money" ? "Orange Money" : "MTN MoMo"}</p>
                  {payment.senderName && <p className="mt-1 text-[11px] text-stone-400">Compte déclarant : {payment.senderName}{payment.senderPhone ? ` · ${payment.senderPhone}` : ""}</p>}
                </div>
                <div className="text-right">
                  <p className="font-black text-emerald-950">{formatPrice(payment.amount)}</p>
                  <span className={`mt-1 inline-block rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${status.className}`}>{status.label}</span>
                  {payment.adminValidatedAt && <p className="mt-1 flex items-center justify-end gap-1 text-[10px] font-bold text-emerald-700"><BadgeCheck size={11} /> Supervisé</p>}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                {!payment.adminValidatedAt && payment.status !== "rejected" && (
                  <button disabled={busyId === payment.id} onClick={() => void validate(payment.id)} className="flex items-center gap-1.5 rounded-full bg-emerald-950 px-4 py-2 text-[11px] font-black text-white disabled:opacity-50">
                    {busyId === payment.id ? <LoaderCircle size={12} className="animate-spin" /> : <Check size={12} />} Valider (supervision)
                  </button>
                )}
                {payment.status !== "rejected" && payment.status !== "seller_confirmed" && (
                  rejectingId === payment.id ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <input autoFocus value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Motif du rejet" className="rounded-xl border border-rose-200 px-3 py-2 text-xs outline-none" />
                      <button disabled={busyId === payment.id || !rejectReason.trim()} onClick={() => void reject(payment.id)} className="rounded-full bg-rose-700 px-4 py-2 text-[11px] font-black text-white disabled:opacity-50">Confirmer le rejet</button>
                      <button onClick={() => { setRejectingId(null); setRejectReason(""); }} className="rounded-full px-3 py-2 text-[11px] font-bold text-stone-500">Annuler</button>
                    </span>
                  ) : (
                    <button onClick={() => setRejectingId(payment.id)} className="rounded-full border border-rose-300 px-4 py-2 text-[11px] font-black text-rose-700">Rejeter</button>
                  )
                )}
                {payment.status === "rejected" && <span className="text-[11px] font-semibold text-rose-700">Rejeté : {payment.rejectedReason}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Une jauge de confiance visuelle — plus rassurante qu'un chiffre brut pour
// un visiteur non technique. Jamais le détail des litiges (décision actée).
function TrustScoreGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const tone = clamped >= 75 ? { bar: "bg-emerald-500", label: "Confiance élevée" }
    : clamped >= 50 ? { bar: "bg-amber-400", label: "Confiance correcte" }
    : { bar: "bg-rose-400", label: "Historique limité" };
  return (
    <div>
      <div className="flex items-center justify-between text-xs font-bold text-white/70">
        <span>Indice de confiance Économia</span>
        <span className="text-white">{clamped.toFixed(0)}/100</span>
      </div>
      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
        <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${clamped}%` }} />
      </div>
      <p className="mt-1.5 text-[11px] text-white/50">{tone.label}</p>
    </div>
  );
}

// Badge de confiance calculé côté base (seller_badges). Libellé court,
// ton sobre : on récompense la constance, pas le marketing.
function TrustBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-800 ring-1 ring-inset ring-emerald-200">
      <BadgeCheck size={11} /> {label}
    </span>
  );
}

// Le profil public d'un acteur : consultable par n'importe quel autre
// utilisateur en cliquant sur son nom (façon Facebook).
// Publications d'une entreprise, visibles publiquement sur son profil.
// Lecture et commentaires ouverts à tous les visiteurs connectés,
// pas de suppression ici (réservée au tableau de bord du propriétaire).
function PublicBusinessPosts({ businessId }: { businessId: string }) {
  const [posts, setPosts] = useState<BusinessPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchBusinessPosts(businessId)
      .then((result) => { if (!cancelled) setPosts(result); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [businessId]);

  if (loading) return <div className="mt-8 py-6 text-center"><LoaderCircle size={18} className="mx-auto animate-spin text-stone-400" /></div>;
  if (!posts.length) return null;

  return (
    <div className="mt-10">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-700">Publications</p>
      <div className="mt-4 space-y-4">
        {posts.map((post) => <BusinessPostCard key={post.id} post={post} canDelete={false} onDeleted={() => {}} />)}
      </div>
    </div>
  );
}

// Annuaire public : liste toutes les entreprises actives, cliquables,
// pour qu'on puisse les découvrir sans forcément passer par une annonce.
function BusinessDirectoryModal({ onClose, onOpenProfile }: { onClose: () => void; onOpenProfile: (ownerId: string) => void }) {
  const [businesses, setBusinesses] = useState<DirectoryBusiness[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"list" | "map">("list");
  // Chaque compte a désormais une page, y compris toute neuve et vide : par défaut on
  // n'affiche que celles avec un vrai contenu (secteur renseigné, vérifiée, ou une annonce
  // publiée) pour ne pas noyer l'annuaire — rien n'est masqué définitivement, juste replié.
  const [showEmptyPages, setShowEmptyPages] = useState(false);

  useEffect(() => {
    fetchBusinessDirectory().then(setBusinesses).finally(() => setLoading(false));
  }, []);

  const isPopulated = (b: DirectoryBusiness) => Boolean(b.sector) || b.isVerified || b.hasListings;
  const emptyPagesCount = businesses.filter((b) => !isPopulated(b)).length;
  const scoped = showEmptyPages ? businesses : businesses.filter(isPopulated);

  const filtered = scoped.filter((b) =>
    !query.trim() || [b.name, b.sector, b.city].filter(Boolean).join(" ").toLowerCase().includes(query.trim().toLowerCase())
  );

  // Seules les entreprises dont la ville est reconnue peuvent être placées sur la carte —
  // pas de position inventée pour les autres. Le léger décalage (jitterFromId) évite que
  // plusieurs entreprises d'une même ville se superposent, sans prétendre à un GPS exact.
  const mapMarkers = filtered.flatMap((business) => {
    const cityCoords = resolveCityCoordinates(business.city);
    if (!cityCoords) return [];
    return [{
      id: business.ownerId,
      position: jitterFromId(cityCoords, business.ownerId),
      label: business.name,
      sublabel: [business.sector, business.city].filter(Boolean).join(" · "),
      color: business.isVerified ? "#065f46" : "#78716c",
    }];
  });

  return (
    <ModalShell onClose={onClose} label="Annuaire des entreprises" wide>
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-7 sm:p-10">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Découvrir</p>
        <h2 className="mt-2 font-display text-3xl font-semibold text-emerald-950">Entreprises sur Économia</h2>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, secteur, ville..."
            className="w-full flex-1 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-700"
          />
          <div className="flex shrink-0 gap-1 rounded-xl border border-stone-200 bg-white p-1">
            <button
              onClick={() => setView("list")}
              className={`rounded-lg px-3 py-2 text-xs font-black transition ${view === "list" ? "bg-emerald-950 text-white" : "text-stone-500"}`}
            >
              Liste
            </button>
            <button
              onClick={() => setView("map")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black transition ${view === "map" ? "bg-emerald-950 text-white" : "text-stone-500"}`}
            >
              <MapPin size={13} /> Carte
            </button>
          </div>
        </div>

        {!loading && emptyPagesCount > 0 && (
          <label className="mt-3 flex w-fit items-center gap-2 text-xs font-semibold text-stone-500">
            <input type="checkbox" checked={showEmptyPages} onChange={(e) => setShowEmptyPages(e.target.checked)} className="h-4 w-4 accent-emerald-800" />
            Afficher aussi les pages pas encore complétées ({emptyPagesCount})
          </label>
        )}

        {loading ? (
          <div className="py-16 text-center"><LoaderCircle size={22} className="mx-auto animate-spin text-stone-400" /></div>
        ) : view === "map" ? (
          mapMarkers.length ? (
            <div className="mt-6">
              <LeafletMap markers={mapMarkers} height={440} onMarkerClick={onOpenProfile} />
              <p className="mt-2 text-[11px] text-stone-400">
                Position approximative, à l'échelle de la ville — pas une localisation GPS exacte du vendeur.
              </p>
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-stone-500">Aucune entreprise avec une ville reconnue pour l'instant.</div>
          )
        ) : filtered.length ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((business) => (
              <button key={business.ownerId} onClick={() => onOpenProfile(business.ownerId)} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-left transition hover:border-emerald-300 hover:shadow-sm">
                {business.logoUrl ? <img src={business.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" /> : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-800"><Briefcase size={18} /></span>}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-stone-900">{business.name}</p>
                    {business.isVerified && <ShieldCheck size={14} className="shrink-0 text-emerald-700" />}
                  </div>
                  <p className="truncate text-xs text-stone-500">{[business.sector, business.city].filter(Boolean).join(" · ") || "Économia"}</p>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="py-16 text-center text-sm text-stone-500">Aucune entreprise trouvée pour l'instant.</div>
        )}
      </div>
    </ModalShell>
  );
}

function PublicProfileModal({
  profileId,
  isOwnProfile,
  onClose,
  onEditPage,
  onOpenListing,
}: {
  profileId: string;
  isOwnProfile: boolean;
  onClose: () => void;
  onEditPage: () => void;
  onOpenListing: (listingId: string) => void;
}) {
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPublicProfile(profileId)
      .then((result) => { if (!cancelled) setProfile(result); })
      .catch((error) => { if (!cancelled) setErrorMessage(error instanceof Error ? error.message : "Profil introuvable."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [profileId]);

  return (
    <ModalShell onClose={onClose} label="Profil public" wide>
      {loading ? (
        <div className="py-24 text-center"><LoaderCircle size={24} className="mx-auto animate-spin text-stone-400" /></div>
      ) : !profile ? (
        <div className="py-24 text-center text-sm text-stone-500">{errorMessage || "Ce profil n'est pas disponible."}</div>
      ) : (
        <div>
          <div className="bg-emerald-950 p-6 pb-8 pt-10 text-white min-[380px]:p-8 sm:p-10 lg:rounded-t-[2rem]">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt="" className="h-20 w-20 shrink-0 rounded-full object-cover ring-4 ring-white/10" />
              ) : (
                <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-lime-300 font-display text-2xl text-emerald-950">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-3xl font-semibold">{profile.displayName}</h2>
                  {profile.isVerified && <span className="flex items-center gap-1 rounded-full bg-lime-300 px-2.5 py-1 text-[10px] font-black text-emerald-950"><ShieldCheck size={12} /> Certifié</span>}
                </div>
                <p className="mt-1 text-sm text-white/60">
                  {[profile.city, profile.country].filter(Boolean).join(", ") || "Localisation non renseignée"} · Membre depuis {new Date(profile.memberSince).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-white/50">
                  <span className={`h-1.5 w-1.5 rounded-full ${profile.lastSeenAt && Date.now() - new Date(profile.lastSeenAt).getTime() < 3 * 24 * 60 * 60 * 1000 ? "bg-lime-300" : "bg-white/30"}`} />
                  {profile.lastSeenAt
                    ? Date.now() - new Date(profile.lastSeenAt).getTime() < 3 * 24 * 60 * 60 * 1000
                      ? "Actif récemment"
                      : `Vu le ${new Date(profile.lastSeenAt).toLocaleDateString("fr-FR")}`
                    : "Activité non disponible"}
                </p>
                {profile.bio && <p className="mt-2 max-w-xl text-sm leading-6 text-white/70">{profile.bio}</p>}
              </div>
            </div>
            <div className="mt-6 max-w-sm"><TrustScoreGauge score={profile.trustScore} /></div>
            {(profile.badges.length > 0 || profile.successfulTransactions > 0) && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {profile.badges.map((badge) => <span key={badge} className="inline-flex items-center gap-1 rounded-full bg-lime-300/15 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-lime-200 ring-1 ring-inset ring-lime-300/30"><BadgeCheck size={11} /> {badge}</span>)}
                {profile.successfulTransactions > 0 && <span className="text-[11px] font-semibold text-white/60">{profile.successfulTransactions} vente{profile.successfulTransactions > 1 ? "s" : ""} réussie{profile.successfulTransactions > 1 ? "s" : ""}</span>}
              </div>
            )}
          </div>

          <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] min-[380px]:p-7 sm:p-10">
            {profile.business && (
              <div className="mb-8 rounded-2xl border border-stone-200 bg-white p-5">
                <div className="flex items-center gap-3">
                  {profile.business.logoUrl ? <img src={profile.business.logoUrl} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-100 text-emerald-800"><Store size={20} /></span>}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-stone-900">{profile.business.name}</p>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black text-emerald-700">Depuis {new Date(profile.business.since).getFullYear()}</span>
                    </div>
                    {profile.business.sector && <p className="text-xs text-stone-500">{profile.business.sector}</p>}
                  </div>
                </div>
                {profile.business.description && <p className="mt-3 text-sm leading-6 text-stone-600">{profile.business.description}</p>}
                {isOwnProfile && !profile.business.sector && !profile.business.description && !profile.business.logoUrl && (
                  <button onClick={onEditPage} className="mt-3 flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline">
                    <Settings size={13} /> Cette page n'a pas encore été complétée — la personnaliser
                  </button>
                )}
              </div>
            )}

            {profile.business && <PublicBusinessPosts businessId={profile.business.id} />}

            <div className="flex items-center justify-between">
              <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-700">Catalogue ({profile.listings.length})</p>
              {profile.reviewsCount > 0 && (
                <p className="flex items-center gap-1 text-xs font-bold text-stone-600">
                  <Star size={13} fill="currentColor" className="text-amber-500" /> {profile.averageRating.toFixed(1)} · {profile.reviewsCount} avis
                </p>
              )}
            </div>
            {profile.listings.length ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {profile.listings.map((listing) => (
                  <button key={listing.id} onClick={() => onOpenListing(listing.id)} className="group text-left">
                    <span className="block aspect-square overflow-hidden rounded-xl bg-stone-200">
                      {listing.image && <img src={listing.image} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />}
                    </span>
                    <span className="mt-2 block truncate text-xs font-bold text-stone-800">{listing.title}</span>
                    <span className="block text-xs font-black text-emerald-950">{formatPrice(listing.price)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-stone-500">Aucune annonce publiée pour l'instant.</p>
            )}

            {profile.reviews.length > 0 && (
              <div className="mt-10">
                <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-700">Avis reçus</p>
                <div className="mt-4 space-y-3">
                  {profile.reviews.map((review) => (
                    <div key={review.id} className="rounded-2xl border border-stone-200 bg-white p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold text-stone-800">{review.reviewerName}</p>
                        <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                          <Star size={12} fill="currentColor" /> {review.rating}/5
                        </span>
                      </div>
                      {review.comment && <p className="mt-2 text-sm leading-6 text-stone-600">{review.comment}</p>}
                      <p className="mt-2 text-[11px] text-stone-400">Achat vérifié · {new Date(review.createdAt).toLocaleDateString("fr-FR")}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </ModalShell>
  );
}

function ProfileModal({
  userName,
  userVerified,
  verificationStatus,
  orders,
  products,
  onClose,
  onPublish,
  onRequestVerification,
  onLogout,
}: {
  userName: string;
  userVerified: boolean;
  verificationStatus?: "pending" | "approved" | "rejected";
  orders: Order[];
  products: Product[];
  onClose: () => void;
  onPublish: () => void;
  onRequestVerification: (note: string) => Promise<void> | void;
  onLogout: () => Promise<void> | void;
}) {
  const [tab, setTab] = useState<"activity" | "orders" | "offers">("activity");
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [verificationNote, setVerificationNote] = useState("");
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verificationError, setVerificationError] = useState("");
  const [buyerOrdersCount, setBuyerOrdersCount] = useState(0);
  const [sellerOrdersCount, setSellerOrdersCount] = useState(0);
  const realOrdersCount = buyerOrdersCount + sellerOrdersCount;
  const ownProducts = products.filter((product) => product.seller === "Votre boutique");
  const profileStats: { label: string; value: string | number; icon: LucideIcon }[] = [
    { label: "Offres publiées", value: ownProducts.length, icon: Store },
    { label: "Demandes en cours", value: orders.filter((order) => order.status !== "Terminée").length, icon: ShoppingCart },
    { label: "Visibilité du profil", value: "Bonne", icon: Eye },
  ];

  return (
    <ModalShell onClose={onClose} label="Mon espace Économia" wide>
      <div className="min-h-0 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-6 min-[380px]:pt-10 sm:min-h-[600px] sm:p-10">
        <div className="flex flex-col gap-5 pr-10 sm:flex-row sm:items-center">
          <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-emerald-950 font-display text-2xl text-lime-300">
            {userName.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Espace membre</p>
            <h2 className="mt-1 truncate font-display text-3xl font-semibold text-emerald-950">{userName}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-500">
              Profil entrepreneur · Douala
              {userVerified && <ShieldCheck size={16} className="text-emerald-700" />}
            </p>
          </div>
          <button className="flex w-fit items-center gap-2 rounded-full border border-stone-200 px-4 py-2.5 text-xs font-bold text-stone-600">
            <Settings size={15} /> Modifier
          </button>
        </div>

        <div className={`mt-6 rounded-2xl border p-5 ${userVerified ? "border-emerald-200 bg-emerald-50" : verificationStatus === "pending" ? "border-amber-200 bg-amber-50" : "border-stone-200 bg-white"}`}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${userVerified ? "bg-emerald-700 text-white" : "bg-stone-100 text-stone-500"}`}><ShieldCheck size={19} /></span>
              <div>
                <p className="text-sm font-black text-stone-900">{userVerified ? "Profil professionnel certifié" : verificationStatus === "pending" ? "Certification en cours d'examen" : "Renforcez la confiance de vos clients"}</p>
                <p className="mt-1 text-xs leading-5 text-stone-500">{userVerified ? "Votre badge indique que votre identité professionnelle a été vérifiée." : verificationStatus === "pending" ? "Un administrateur étudie votre demande. Vous recevrez une notification." : "Envoyez une demande. Seul un administrateur peut accorder le badge certifié."}</p>
              </div>
            </div>
            {!userVerified && verificationStatus !== "pending" && <button onClick={() => setVerificationOpen((current) => !current)} className="shrink-0 rounded-full bg-emerald-950 px-5 py-3 text-xs font-black text-white">Demander le badge</button>}
          </div>
          {verificationOpen && !userVerified && verificationStatus !== "pending" && (
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                setVerificationLoading(true);
                setVerificationError("");
                try {
                  await onRequestVerification(verificationNote);
                  setVerificationOpen(false);
                } catch (error) {
                  setVerificationError(error instanceof Error ? error.message : "Demande impossible.");
                } finally {
                  setVerificationLoading(false);
                }
              }}
              className="mt-5 border-t border-stone-200 pt-4"
            >
              <label className="block text-xs font-bold text-stone-600">Présentez votre activité et les éléments qui permettent de la vérifier<textarea value={verificationNote} onChange={(event) => setVerificationNote(event.target.value)} required minLength={10} rows={3} placeholder="Nom de l'activité, localisation, existence légale ou présence physique..." className="mt-2 w-full resize-none rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-normal outline-none focus:border-emerald-700" /></label>
              {verificationError && <p className="mt-2 text-xs font-bold text-rose-700">{verificationError}</p>}
              <button disabled={verificationLoading} className="mt-3 flex min-h-11 items-center gap-2 rounded-xl bg-emerald-950 px-5 text-xs font-black text-white disabled:opacity-50">{verificationLoading && <LoaderCircle size={15} className="animate-spin" />} Envoyer la demande</button>
            </form>
          )}
        </div>

        <div className="no-scrollbar mt-8 flex gap-5 overflow-x-auto border-b border-stone-200 sm:gap-6">
          {([
            ["activity", "Aperçu"],
            ["orders", `Commandes (${orders.length + realOrdersCount})`],
            ["offers", `Mes offres (${ownProducts.length})`],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              className={`relative shrink-0 pb-3 text-sm font-bold ${tab === value ? "text-emerald-900" : "text-stone-400"}`}
            >
              {label}
              {tab === value && <motion.span layoutId="profile-tab" className="absolute inset-x-0 -bottom-px h-0.5 bg-emerald-800" />}
            </button>
          ))}
        </div>

        {tab === "activity" && (
          <div className="mt-7">
            <WalletPanel />
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {profileStats.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-2xl bg-white p-5 shadow-sm">
                <Icon size={19} className="text-emerald-700" />
                <p className="mt-6 text-2xl font-black text-emerald-950">{String(value)}</p>
                <p className="mt-1 text-xs font-semibold text-stone-500">{label}</p>
              </div>
            ))}
            <div className="sm:col-span-3 rounded-2xl bg-emerald-950 p-6 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-lime-300">Prochaine étape recommandée</p>
              <div className="mt-3 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <p className="max-w-xl font-display text-2xl font-semibold">Publiez votre première offre pour être découvert par de nouveaux clients.</p>
                <button onClick={onPublish} className="shrink-0 rounded-full bg-lime-300 px-5 py-3 text-sm font-black text-emerald-950">Publier</button>
              </div>
            </div>
          </div>
          </div>
        )}

        {tab === "orders" && (
          <div className="mt-6">
            <RealOrdersPanel role="buyer" onCountChange={setBuyerOrdersCount} />
            <RealOrdersPanel role="seller" onCountChange={setSellerOrdersCount} />
          <div className="mt-6 divide-y divide-stone-200">
            {orders.length ? orders.map((order) => (
              <div key={order.id} className="flex flex-col gap-3 py-5 first:pt-0 min-[480px]:flex-row min-[480px]:items-center">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-amber-100 text-amber-800"><ShoppingCart size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-stone-900">{order.title}</p>
                  <p className="mt-1 text-xs text-stone-500">{order.seller} · {order.date}</p>
                </div>
                <div className="min-[480px]:text-right">
                  <p className="text-sm font-black text-emerald-950">{formatPrice(order.amount)}</p>
                  <p className="mt-1 text-xs font-bold text-amber-700">{order.status}</p>
                </div>
              </div>
            )) : (
              <div className="py-16 text-center text-sm text-stone-500">Vous n'avez encore envoyé aucune demande.</div>
            )}
          </div>
          </div>
        )}

        {tab === "offers" && (
          <div className="mt-6">
            {ownProducts.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {ownProducts.map((product) => (
                  <div key={product.id} className="flex gap-3 rounded-2xl bg-white p-3 shadow-sm">
                    <img src={product.image} alt="" className="h-20 w-20 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1 py-1">
                      <p className="truncate text-sm font-bold">{product.title}</p>
                      <p className="mt-1 text-xs text-stone-500">{formatPrice(product.price)}</p>
                      <p className="mt-2 text-[11px] font-bold text-amber-700">{product.status || "Publié"}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-16 text-center">
                <Store size={28} className="mx-auto text-stone-300" />
                <p className="mt-3 text-sm text-stone-500">Votre boutique n'a pas encore d'offre.</p>
                <button onClick={onPublish} className="mt-4 text-sm font-black text-emerald-800 hover:underline">Créer une offre</button>
              </div>
            )}
          </div>
        )}

        <button onClick={onLogout} className="mt-8 flex items-center gap-2 text-xs font-bold text-rose-700 hover:underline">
          <LogOut size={15} /> Se déconnecter
        </button>
      </div>
    </ModalShell>
  );
}

function AdminAccessModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}) {
  const [error, setError] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (!isSupabaseConfigured) throw new Error("Configurez Supabase avant d'utiliser le compte administrateur.");
      const data = new FormData(event.currentTarget);
      await signInAsAdmin(String(data.get("email")), String(data.get("password")));
      await onSuccess();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Connexion administrateur impossible.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell onClose={onClose} label="Accès administrateur">
      <form onSubmit={submit} className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-6 min-[380px]:pt-10 sm:p-10">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-950 text-lime-300"><LockKeyhole size={24} /></span>
        <h2 className="mt-6 font-display text-3xl font-semibold text-emerald-950">Accès administration</h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Cet espace permet de modérer les offres, les utilisateurs et les signalements.
        </p>
        <div className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-stone-700">E-mail administrateur<input name="email" type="email" required autoFocus placeholder="admin@votre-domaine.com" className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" /></label>
          <label className="block text-sm font-semibold text-stone-700">Mot de passe<span className="relative mt-2 block"><input name="password" type={showCode ? "text" : "password"} required minLength={8} placeholder="Votre mot de passe" className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 pr-12 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" /><button type="button" onClick={() => setShowCode((current) => !current)} className="absolute right-3 top-2.5 grid h-9 w-9 place-items-center text-stone-400" aria-label="Afficher le mot de passe">{showCode ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
        </div>
        {error && <p className="mt-2 text-xs font-bold text-rose-700">{error}</p>}
        <button disabled={loading} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 py-4 text-sm font-black text-white hover:bg-emerald-800 disabled:opacity-60">
          {loading ? <LoaderCircle size={17} className="animate-spin" /> : <>Ouvrir le tableau de bord <ArrowRight size={17} /></>}
        </button>
        <p className="mt-4 text-center text-[10px] leading-4 text-stone-400">Cette page n'est accessible que par son adresse privée. Aucun accès administrateur n'est affiché sur le site public.</p>
      </form>
    </ModalShell>
  );
}

function CreateCertifiedUserModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (input: { displayName: string; email: string; password: string; role: string }) => Promise<void> | void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  return (
    <ModalShell onClose={onClose} label="Créer un utilisateur certifié">
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setLoading(true);
          setError("");
          try {
            await onCreate({
              displayName: String(data.get("displayName")), email: String(data.get("email")),
              password: String(data.get("password")), role: String(data.get("role")),
            });
          } catch (createError) {
            setError(createError instanceof Error ? createError.message : "Création impossible.");
          } finally {
            setLoading(false);
          }
        }}
        className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-7 sm:p-10"
      >
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-950 text-lime-300"><UserCheck size={24} /></span>
        <h2 className="mt-6 font-display text-3xl font-semibold text-emerald-950">Créer un profil certifié</h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">Le compte sera actif immédiatement avec un e-mail confirmé et un badge professionnel.</p>
        <div className="mt-6 space-y-4">
          <label className="block text-sm font-semibold text-stone-700">Nom complet ou activité<input name="displayName" required minLength={2} className="mt-2 w-full rounded-xl border border-stone-200 px-4 py-3.5 font-normal outline-none focus:border-emerald-700" /></label>
          <label className="block text-sm font-semibold text-stone-700">Adresse e-mail<input name="email" type="email" required className="mt-2 w-full rounded-xl border border-stone-200 px-4 py-3.5 font-normal outline-none focus:border-emerald-700" /></label>
          <label className="block text-sm font-semibold text-stone-700">Mot de passe provisoire<input name="password" type="password" required minLength={8} placeholder="8 caractères minimum" className="mt-2 w-full rounded-xl border border-stone-200 px-4 py-3.5 font-normal outline-none focus:border-emerald-700" /></label>
          <label className="block text-sm font-semibold text-stone-700">Type de profil<select name="role" className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none"><option value="seller">Vendeur</option><option value="producer">Producteur</option><option value="service_provider">Prestataire</option><option value="entrepreneur">Entrepreneur</option><option value="creator">Créateur éducatif</option><option value="buyer">Acheteur</option></select></label>
        </div>
        {error && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{error}</p>}
        <button disabled={loading} className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 text-sm font-black text-white disabled:opacity-50">{loading ? <LoaderCircle size={17} className="animate-spin" /> : <UserCheck size={17} />} Créer et certifier</button>
      </form>
    </ModalShell>
  );
}

// ---- Panneau admin : résolution des litiges ------------------------

type AdminDispute = {
  id: string;
  disputeRef: string;
  orderId: string;
  orderNumber: string;
  listingTitle: string;
  amount: number;
  reason: string;
  description: string;
  level: string;
  status: string;
  openedByName: string;
  buyerId: string;
  sellerId: string;
  buyerName: string;
  sellerName: string;
  buyerTrustScore: number;
  sellerTrustScore: number;
  createdAt: string;
};

async function fetchAdminDisputes(): Promise<AdminDispute[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("disputes")
    .select(`
      id, dispute_ref, order_id, reason, description, level, status, created_at,
      opener:profiles!disputes_opened_by_fkey(display_name),
      order:orders(
        order_number, total_amount, buyer_id, seller_id,
        listing:listings(title),
        buyer:profiles!orders_buyer_id_fkey(display_name),
        seller:profiles!orders_seller_id_fkey(display_name)
      )
    `)
    .order("created_at", { ascending: false });
  if (error) throw error;

  const rows = (data ?? []) as any[];
  const trustScoreByProfile = new Map<string, number>();
  const profileIds = Array.from(new Set(rows.flatMap((row) => [row.order?.buyer_id, row.order?.seller_id]).filter(Boolean)));
  if (profileIds.length) {
    const { data: scores } = await supabase.from("trust_scores").select("profile_id, score").in("profile_id", profileIds);
    (scores ?? []).forEach((s: any) => trustScoreByProfile.set(s.profile_id, Number(s.score)));
  }

  return rows.map((row) => ({
    id: row.id,
    disputeRef: row.dispute_ref,
    orderId: row.order_id,
    orderNumber: row.order?.order_number ?? "",
    listingTitle: row.order?.listing?.title ?? "Produit",
    amount: Number(row.order?.total_amount ?? 0),
    reason: row.reason,
    description: row.description ?? "",
    level: row.level,
    status: row.status,
    openedByName: row.opener?.display_name ?? "Utilisateur",
    buyerId: row.order?.buyer_id,
    sellerId: row.order?.seller_id,
    buyerName: row.order?.buyer?.display_name ?? "Acheteur",
    sellerName: row.order?.seller?.display_name ?? "Vendeur",
    buyerTrustScore: trustScoreByProfile.get(row.order?.buyer_id) ?? 50,
    sellerTrustScore: trustScoreByProfile.get(row.order?.seller_id) ?? 50,
    createdAt: row.created_at,
  }));
}

const disputeLevelLabel: Record<string, string> = {
  level_1: "Niveau 1 · Simple",
  level_2: "Niveau 2 · Important",
  level_3: "Niveau 3 · Fraude potentielle",
};

function AdminDisputesPanel() {
  const [disputes, setDisputes] = useState<AdminDispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdminDispute | null>(null);
  const [decisionType, setDecisionType] = useState<"release_to_seller" | "partial_refund" | "full_refund" | "return_required">("partial_refund");
  const [reason, setReason] = useState("");
  const [buyerRefund, setBuyerRefund] = useState(0);
  const [sellerRelease, setSellerRelease] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const refresh = () => {
    setLoading(true);
    fetchAdminDisputes()
      .then(setDisputes)
      .catch((error) => setErrorMessage(error instanceof Error ? error.message : "Erreur de chargement."))
      .finally(() => setLoading(false));
  };

  useEffect(() => { refresh(); }, []);

  const submitDecision = async () => {
    if (!selected || reason.trim().length < 10) {
      setErrorMessage("La justification doit contenir au moins 10 caractères.");
      return;
    }
    setSubmitting(true);
    setErrorMessage("");
    try {
      const { resolveDispute } = await import("./lib/orders");
      await resolveDispute(selected.id, decisionType, reason, buyerRefund, sellerRelease);
      setSelected(null);
      setReason("");
      setBuyerRefund(0);
      setSellerRelease(0);
      refresh();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Impossible d'enregistrer la décision.");
    } finally {
      setSubmitting(false);
    }
  };

  const openDisputes = disputes.filter((d) => d.status !== "resolved");
  const resolvedDisputes = disputes.filter((d) => d.status === "resolved");

  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Confiance et sécurité</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Litiges</h1>

      {errorMessage && <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{errorMessage}</p>}
      {loading ? (
        <div className="py-16 text-center"><LoaderCircle size={20} className="mx-auto animate-spin text-stone-400" /></div>
      ) : (
        <div className="mt-8 space-y-4">
          {!openDisputes.length && <p className="text-sm text-stone-500">Aucun litige en cours. 🎉</p>}
          {openDisputes.map((dispute) => (
            <div key={dispute.id} className="rounded-2xl border border-rose-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold">{dispute.listingTitle}</h3>
                    <span className="rounded-full bg-rose-100 px-2.5 py-1 text-[10px] font-black text-rose-800">{disputeLevelLabel[dispute.level] ?? dispute.level}</span>
                  </div>
                  <p className="mt-1 text-xs text-stone-400">{dispute.disputeRef} · {dispute.orderNumber} · {formatPrice(dispute.amount)}</p>
                  <p className="mt-2 text-sm font-semibold text-stone-800">Motif : {dispute.reason}</p>
                  {dispute.description && <p className="mt-1 text-sm leading-6 text-stone-600">{dispute.description}</p>}
                  <p className="mt-2 text-xs text-stone-400">Ouvert par {dispute.openedByName}</p>
                </div>
                <div className="shrink-0 space-y-1 rounded-xl bg-stone-50 p-3 text-xs">
                  <p><span className="font-bold text-stone-700">Acheteur</span> {dispute.buyerName} · Trust {dispute.buyerTrustScore.toFixed(0)}/100</p>
                  <p><span className="font-bold text-stone-700">Vendeur</span> {dispute.sellerName} · Trust {dispute.sellerTrustScore.toFixed(0)}/100</p>
                </div>
              </div>

              {selected?.id !== dispute.id ? (
                <button onClick={() => { setSelected(dispute); setBuyerRefund(0); setSellerRelease(dispute.amount); }} className="mt-4 rounded-full bg-emerald-950 px-4 py-2 text-xs font-black text-white">
                  Examiner et statuer
                </button>
              ) : (
                <div className="mt-5 space-y-3 border-t border-stone-200 pt-4">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {([
                      ["full_refund", "Remboursement total"],
                      ["partial_refund", "Remboursement partiel"],
                      ["release_to_seller", "Libérer au vendeur"],
                      ["return_required", "Retour exigé"],
                    ] as const).map(([value, label]) => (
                      <button
                        key={value}
                        onClick={() => setDecisionType(value)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold ${decisionType === value ? "border-emerald-700 bg-emerald-50 text-emerald-900" : "border-stone-200 text-stone-500"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="text-xs font-bold text-stone-600">Montant remboursé à l'acheteur
                      <input type="number" min={0} max={dispute.amount} value={buyerRefund} onChange={(e) => setBuyerRefund(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
                    </label>
                    <label className="text-xs font-bold text-stone-600">Montant versé au vendeur
                      <input type="number" min={0} max={dispute.amount} value={sellerRelease} onChange={(e) => setSellerRelease(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
                    </label>
                  </div>
                  <label className="block text-xs font-bold text-stone-600">Justification (obligatoire, min. 10 caractères)
                    <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="mt-1 w-full resize-none rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" placeholder="Expliquez la décision en vous appuyant sur les preuves disponibles." />
                  </label>
                  <div className="flex gap-2">
                    <button disabled={submitting} onClick={submitDecision} className="flex items-center gap-2 rounded-full bg-emerald-950 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50">
                      {submitting && <LoaderCircle size={14} className="animate-spin" />} Valider la décision
                    </button>
                    <button onClick={() => setSelected(null)} className="rounded-full px-5 py-2.5 text-xs font-bold text-stone-500">Annuler</button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {resolvedDisputes.length > 0 && (
            <div className="pt-6">
              <p className="text-xs font-black uppercase tracking-[0.14em] text-stone-400">Litiges résolus</p>
              <div className="mt-3 space-y-2">
                {resolvedDisputes.map((dispute) => (
                  <div key={dispute.id} className="rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-500">
                    {dispute.listingTitle} · {dispute.disputeRef} · Résolu
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AdminDashboard({
  products,
  videos,
  verificationRequests,
  users,
  reports,
  stories,
  onBack,
  onProductStatus,
  onDeleteProduct,
  onVideoStatus,
  onStoryStatus,
  onDeleteVideo,
  onReviewVerification,
  onCreateCertifiedUser,
  onToggleUserVerification,
  onToggleUserStatus,
  onResolveReport,
}: {
  products: Product[];
  videos: EducationalVideo[];
  verificationRequests: VerificationRequest[];
  users: AdminUser[];
  reports: Report[];
  stories: Story[];
  onBack: () => void;
  onProductStatus: (id: number, status: Product["status"]) => void;
  onDeleteProduct: (id: number) => void;
  onVideoStatus: (id: number, status: EducationalVideo["status"]) => void;
  onStoryStatus: (id: string, status: "published" | "hidden" | "rejected") => Promise<void> | void;
  onDeleteVideo: (id: number) => void;
  onReviewVerification: (id: string, decision: "approved" | "rejected") => Promise<void> | void;
  onCreateCertifiedUser: (input: { displayName: string; email: string; password: string; role: string }) => Promise<void> | void;
  onToggleUserVerification: (id: number) => void;
  onToggleUserStatus: (id: number) => void;
  onResolveReport: (id: number) => void;
}) {
  const [tab, setTab] = useState<"overview" | "products" | "videos" | "stories" | "users" | "verification" | "reports" | "disputes" | "payments">("overview");
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const openReports = reports.filter((report) => report.status === "Ouvert");
  const navigation = [
    { value: "overview" as const, label: "Vue d'ensemble", icon: LayoutDashboard },
    { value: "products" as const, label: "Annonces", icon: Store },
    { value: "videos" as const, label: "Vidéos", icon: Film },
    { value: "stories" as const, label: "Stories", icon: Play },
    { value: "users" as const, label: "Utilisateurs", icon: Users },
    { value: "verification" as const, label: "Certifications", icon: UserCheck },
    { value: "reports" as const, label: "Signalements", icon: Flag },
    { value: "disputes" as const, label: "Litiges", icon: ShieldCheck },
    { value: "payments" as const, label: "Paiements MoMo", icon: Wallet },
  ];
  const metrics: { label: string; value: number; icon: LucideIcon; note: string }[] = [
    { label: "Utilisateurs", value: users.length, icon: Users, note: "+12% ce mois" },
    { label: "Offres actives", value: products.filter((product) => product.status !== "Masqué").length, icon: Store, note: "Catalogue public" },
    { label: "Stories actives", value: stories.length, icon: Play, note: "Expiration sous 24 h" },
    { label: "Vidéos à vérifier", value: videos.filter((video) => video.status === "En attente").length, icon: Film, note: "Économia Media" },
    { label: "À modérer", value: openReports.length, icon: Flag, note: "Action recommandée" },
  ];

  return (
    <div className="min-h-screen bg-[#f3f5f1] text-stone-900">
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/90 backdrop-blur-xl">
        <div className="flex h-16 items-center justify-between px-4 sm:px-7">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="grid h-10 w-10 place-items-center rounded-full bg-stone-100" aria-label="Retour au site"><ArrowLeft size={19} /></button>
            <Logo compactOnMobile />
            <span className="hidden rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-emerald-800 sm:block">Administration</span>
          </div>
          <div className="flex items-center gap-3">
            <button className="relative grid h-10 w-10 place-items-center rounded-full bg-stone-100"><Bell size={18} />{openReports.length > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500" />}</button>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-950 text-xs font-black text-lime-300">AD</span>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1800px] xl:grid-cols-[250px_1fr]">
        <aside className="sticky top-16 z-30 border-b border-stone-200 bg-white/95 p-3 backdrop-blur lg:p-4 xl:min-h-[calc(100vh-64px)] xl:border-b-0 xl:border-r xl:p-6">
          <nav className="no-scrollbar flex gap-2 overflow-x-auto xl:block xl:space-y-2">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  onClick={() => setTab(item.value)}
                  className={`flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold transition xl:w-full ${tab === item.value ? "bg-emerald-950 text-white" : "text-stone-500 hover:bg-stone-100"}`}
                >
                  <Icon size={18} /> {item.label}
                  {item.value === "reports" && openReports.length > 0 && <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[10px] text-white">{openReports.length}</span>}
                  {item.value === "verification" && verificationRequests.filter((request) => request.status === "pending").length > 0 && <span className="ml-auto rounded-full bg-amber-500 px-2 py-0.5 text-[10px] text-white">{verificationRequests.filter((request) => request.status === "pending").length}</span>}
                </button>
              );
            })}
          </nav>
          <button onClick={onBack} className="mt-8 hidden items-center gap-2 px-4 text-xs font-bold text-stone-400 hover:text-rose-700 xl:flex"><LogOut size={15} /> Quitter l'administration</button>
        </aside>

        <main className="min-w-0 p-4 min-[380px]:p-5 sm:p-7 lg:p-9 xl:p-10">
          {tab === "overview" && (
            <>
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Pilotage Économia</p>
                <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Vue d'ensemble</h1>
                <p className="mt-2 text-sm text-stone-500">Suivez l'activité et traitez les éléments qui demandent votre attention.</p>
              </div>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {metrics.map(({ label, value, icon: Icon, note }) => (
                  <div key={label} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between"><Icon size={19} className="text-emerald-700" /><BarChart3 size={16} className="text-stone-300" /></div>
                    <p className="mt-6 text-3xl font-black text-emerald-950"><AnimatedCounter value={value} /></p>
                    <p className="mt-1 text-sm font-bold text-stone-700">{label}</p>
                    <p className="mt-2 text-[11px] text-stone-400">{note}</p>
                  </div>
                ))}
              </div>
              <div className="mt-7 grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
                <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between"><h2 className="font-display text-2xl font-semibold text-emerald-950">Signalements récents</h2><button onClick={() => setTab("reports")} className="text-xs font-black text-emerald-800">Tout voir</button></div>
                  <div className="mt-5 divide-y divide-stone-200">
                    {openReports.map((report) => (
                      <div key={report.id} className="flex gap-4 py-4 first:pt-0">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-700"><Flag size={17} /></span>
                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{report.productTitle}</p><p className="mt-1 text-xs leading-5 text-stone-500">{report.reason}</p></div>
                        <button onClick={() => setTab("reports")} className="text-xs font-bold text-emerald-800">Examiner</button>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl bg-emerald-950 p-6 text-white">
                  <ShieldCheck size={25} className="text-lime-300" />
                  <h2 className="mt-6 font-display text-2xl font-semibold">Qualité de la plateforme</h2>
                  <p className="mt-3 text-sm leading-6 text-white/65">La majorité des offres sont conformes. Vérifiez les signalements ouverts pour maintenir la confiance.</p>
                  <button onClick={() => setTab("reports")} className="mt-6 rounded-full bg-lime-300 px-5 py-3 text-xs font-black text-emerald-950">Ouvrir la modération</button>
                </div>
              </div>
            </>
          )}

          {tab === "products" && (
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Catalogue</p>
              <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Gestion des annonces</h1>
              <div className="mt-8 overflow-hidden rounded-2xl border border-stone-200 bg-white">
                <div className="divide-y divide-stone-200 md:hidden">
                  {products.map((product) => (
                    <div key={product.id} className="p-4">
                      <div className="flex gap-3">
                        <img src={product.image} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" />
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-bold text-stone-800">{product.title}</p>
                          <p className="mt-1 truncate text-xs text-stone-500">{product.seller}</p>
                          <p className="mt-1 text-xs font-black text-emerald-950">{formatPrice(product.price)}</p>
                        </div>
                        <span className={`h-fit shrink-0 rounded-full px-2 py-1 text-[9px] font-black ${(product.status || "Publié") === "Masqué" ? "bg-rose-50 text-rose-700" : (product.status || "Publié") === "En attente" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{product.status || "Publié"}</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <button onClick={() => onProductStatus(product.id, (product.status || "Publié") === "Masqué" ? "Publié" : "Masqué")} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-stone-100 px-3 text-xs font-bold">{(product.status || "Publié") === "Masqué" ? <Eye size={16} /> : <EyeOff size={16} />}{(product.status || "Publié") === "Masqué" ? "Afficher" : "Masquer"}</button>
                        <button onClick={() => onDeleteProduct(product.id)} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-700"><Trash2 size={16} /> Supprimer</button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="bg-stone-50 text-xs uppercase tracking-[0.1em] text-stone-400"><tr><th className="px-5 py-4">Annonce</th><th className="px-5 py-4">Vendeur</th><th className="px-5 py-4">Prix</th><th className="px-5 py-4">Statut</th><th className="px-5 py-4 text-right">Actions</th></tr></thead>
                    <tbody className="divide-y divide-stone-200">
                      {products.map((product) => (
                        <tr key={product.id}>
                          <td className="px-5 py-4"><div className="flex items-center gap-3"><img src={product.image} alt="" className="h-11 w-11 rounded-lg object-cover" /><div><p className="font-bold text-stone-800">{product.title}</p><p className="text-xs text-stone-400">{product.category}</p></div></div></td>
                          <td className="px-5 py-4 text-stone-600">{product.seller}</td>
                          <td className="px-5 py-4 font-bold">{formatPrice(product.price)}</td>
                          <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-bold ${(product.status || "Publié") === "Masqué" ? "bg-rose-50 text-rose-700" : (product.status || "Publié") === "En attente" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{product.status || "Publié"}</span></td>
                          <td className="px-5 py-4"><div className="flex justify-end gap-2"><button onClick={() => onProductStatus(product.id, (product.status || "Publié") === "Masqué" ? "Publié" : "Masqué")} className="grid h-9 w-9 place-items-center rounded-lg bg-stone-100" aria-label="Changer la visibilité">{(product.status || "Publié") === "Masqué" ? <Eye size={16} /> : <EyeOff size={16} />}</button><button onClick={() => onDeleteProduct(product.id)} className="grid h-9 w-9 place-items-center rounded-lg bg-rose-50 text-rose-700" aria-label="Supprimer"><Trash2 size={16} /></button></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === "videos" && (
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Économia Media</p>
              <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Modération des vidéos</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">Vérifiez la qualité pédagogique, les droits du contenu et sa conformité avant publication.</p>
              <div className="mt-8 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                {videos.map((video) => (
                  <div key={video.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
                    <div className="relative aspect-video bg-emerald-950">
                      {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" className="h-full w-full object-cover" loading="lazy" /> : <video src={video.videoUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />}
                      <span className="absolute bottom-3 right-3 rounded-md bg-black/75 px-2 py-1 text-[10px] font-black text-white">{formatDuration(video.duration)}</span>
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="line-clamp-2 font-bold">{video.title}</p><p className="mt-1 truncate text-xs text-stone-500">{video.creator} · {video.category}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-black ${video.status === "Publié" ? "bg-emerald-50 text-emerald-700" : video.status === "Masqué" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>{video.status}</span></div>
                      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-100 pt-4">
                        <button onClick={() => onVideoStatus(video.id, "Publié")} className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-emerald-50 px-2 text-[10px] font-black text-emerald-700"><Check size={14} /> Valider</button>
                        <button onClick={() => onVideoStatus(video.id, video.status === "Masqué" ? "Publié" : "Masqué")} className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-stone-100 px-2 text-[10px] font-black">{video.status === "Masqué" ? <Eye size={14} /> : <EyeOff size={14} />} {video.status === "Masqué" ? "Afficher" : "Masquer"}</button>
                        <button onClick={() => onDeleteVideo(video.id)} className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-rose-50 px-2 text-[10px] font-black text-rose-700"><Trash2 size={14} /> Retirer</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "stories" && (
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Contenu éphémère</p>
              <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Modération des stories</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
                Chaque story est reliée à un produit ou à une page — vérifiez que le contenu correspond bien avant validation.
              </p>
              <div className="mt-8 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                {stories.length === 0 && (
                  <p className="col-span-full text-sm text-stone-400">Aucune story à modérer pour le moment.</p>
                )}
                {stories.map((story) => (
                  <div key={story.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
                    <div className="relative aspect-[9/16] max-h-64 bg-emerald-950">
                      {story.mediaType === "image" ? (
                        <img src={story.mediaUrl} alt={story.title} className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <video src={story.mediaUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                      )}
                      <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[9px] font-black ${story.status === "published" ? "bg-emerald-500 text-white" : story.status === "rejected" || story.status === "hidden" ? "bg-rose-500 text-white" : "bg-amber-400 text-emerald-950"}`}>
                        {story.status === "published" ? "Publiée" : story.status === "pending" ? "En attente" : story.status === "rejected" ? "Rejetée" : "Masquée"}
                      </span>
                    </div>
                    <div className="p-4">
                      <p className="line-clamp-2 font-bold">{story.title}</p>
                      <p className="mt-1 truncate text-xs text-stone-500">
                        {story.authorName} · {story.listingTitle ? `Produit : ${story.listingTitle}` : "Reliée à une page"}
                      </p>
                      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-100 pt-4">
                        <button onClick={() => onStoryStatus(story.id, "published")} className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-emerald-50 px-2 text-[10px] font-black text-emerald-700"><Check size={14} /> Valider</button>
                        <button onClick={() => onStoryStatus(story.id, story.status === "hidden" ? "published" : "hidden")} className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-stone-100 px-2 text-[10px] font-black">{story.status === "hidden" ? <Eye size={14} /> : <EyeOff size={14} />} {story.status === "hidden" ? "Afficher" : "Masquer"}</button>
                        <button onClick={() => onStoryStatus(story.id, "rejected")} className="flex min-h-10 items-center justify-center gap-1 rounded-lg bg-rose-50 px-2 text-[10px] font-black text-rose-700"><Trash2 size={14} /> Rejeter</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "users" && (
            <div>
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Communauté</p><h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Utilisateurs</h1></div><button onClick={() => setCreateUserOpen(true)} className="flex min-h-11 w-fit items-center gap-2 rounded-full bg-emerald-950 px-5 text-xs font-black text-white"><UserCheck size={16} /> Créer un utilisateur certifié</button></div>
              <div className="mt-8 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
                {users.map((user) => (
                  <div key={user.id} className="rounded-2xl border border-stone-200 bg-white p-5">
                    <div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-emerald-950 text-xs font-black text-lime-300">{user.name.slice(0, 2).toUpperCase()}</span><div className="min-w-0 flex-1"><div className="flex items-center gap-1.5"><p className="truncate font-bold">{user.name}</p>{user.verified && <ShieldCheck size={16} className="text-emerald-700" />}</div><p className="mt-1 text-xs text-stone-500">{user.role} · {user.location} · {user.listings} offres</p></div><span className={`rounded-full px-3 py-1 text-[10px] font-black ${user.status === "Actif" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{user.status}</span></div>
                    <div className="mt-5 flex flex-col gap-2 border-t border-stone-100 pt-4 min-[440px]:flex-row"><button onClick={() => onToggleUserVerification(user.id)} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-stone-100 px-3 py-2.5 text-xs font-bold"><UserCheck size={15} />{user.verified ? "Retirer le badge" : "Vérifier"}</button><button onClick={() => onToggleUserStatus(user.id)} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-stone-100 px-3 py-2.5 text-xs font-bold">{user.status === "Actif" ? <EyeOff size={15} /> : <Eye size={15} />}{user.status === "Actif" ? "Suspendre" : "Réactiver"}</button></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "verification" && (
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Confiance professionnelle</p>
              <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Demandes de certification</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">Vérifiez l'identité et l'existence de l'activité avant d'accorder un badge.</p>
              <div className="mt-8 space-y-4">
                {verificationRequests.length ? verificationRequests.map((request) => (
                  <div key={request.id} className={`rounded-2xl border bg-white p-5 ${request.status === "pending" ? "border-amber-200" : "border-stone-200 opacity-70"}`}>
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-800"><UserCheck size={19} /></span>
                      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-black">{request.displayName}</p><span className="rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-bold">{request.role}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${request.status === "pending" ? "bg-amber-50 text-amber-700" : request.status === "approved" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{request.status}</span></div><p className="mt-2 text-sm leading-6 text-stone-600">{request.note}</p><p className="mt-1 text-xs text-stone-400">{request.city || "Localisation non renseignée"} · {request.createdAt}</p>{request.documentUrl && <a href={request.documentUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-bold text-emerald-800 underline">Voir le justificatif</a>}</div>
                      {request.status === "pending" && <div className="grid shrink-0 grid-cols-2 gap-2"><button onClick={() => void onReviewVerification(request.id, "rejected")} className="min-h-11 rounded-xl bg-rose-50 px-4 text-xs font-black text-rose-700">Refuser</button><button onClick={() => void onReviewVerification(request.id, "approved")} className="min-h-11 rounded-xl bg-emerald-950 px-4 text-xs font-black text-white">Certifier</button></div>}
                    </div>
                  </div>
                )) : <div className="rounded-2xl border border-stone-200 bg-white py-16 text-center text-sm text-stone-500">Aucune demande de certification.</div>}
              </div>
            </div>
          )}

          {tab === "reports" && (
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Confiance et sécurité</p>
              <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Signalements</h1>
              <div className="mt-8 space-y-4">
                {reports.map((report) => (
                  <div key={report.id} className={`rounded-2xl border bg-white p-5 sm:p-6 ${report.status === "Ouvert" ? "border-rose-200" : "border-stone-200 opacity-65"}`}>
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-start"><span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${report.status === "Ouvert" ? "bg-rose-50 text-rose-700" : "bg-stone-100 text-stone-400"}`}><Flag size={19} /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="min-w-0 font-bold">{report.productTitle}</h3><span className="rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-black">{report.status}</span></div><p className="mt-2 text-sm leading-6 text-stone-600">{report.reason}</p><p className="mt-1 text-xs text-stone-400">Signalé par {report.reporter} · {report.date}</p></div>{report.status === "Ouvert" && <div className="grid w-full shrink-0 grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:w-auto sm:grid-cols-1 lg:grid-cols-2"><button onClick={() => onProductStatus(report.productId, "Masqué")} className="min-h-11 rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-black text-rose-700">Masquer l'offre</button><button onClick={() => onResolveReport(report.id)} className="min-h-11 rounded-xl bg-emerald-950 px-4 py-2.5 text-xs font-black text-white">Marquer résolu</button></div>}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "disputes" && <AdminDisputesPanel />}
          {tab === "payments" && <AdminPaymentsPanel />}
        </main>
      </div>
      <AnimatePresence>{createUserOpen && <CreateCertifiedUserModal onClose={() => setCreateUserOpen(false)} onCreate={async (input) => { await onCreateCertifiedUser(input); setCreateUserOpen(false); }} />}</AnimatePresence>
    </div>
  );
}

function AiAssistant({ onClose }: { onClose: () => void }) {
  const welcomeMessage: AiMessage = {
    role: "assistant",
    content: "Bonjour, je suis Éco. Je peux vous aider à rédiger une annonce, améliorer un prix ou mieux utiliser Économia.",
  };
  const [messages, setMessages] = useState<AiMessage[]>([welcomeMessage]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Au premier affichage : retrouve (ou crée) la conversation persistante
  // de l'utilisateur connecté et recharge son historique précédent.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const id = await getOrCreateConversation();
      if (cancelled) return;
      setConversationId(id);
      if (id) {
        const history = await loadConversationMessages(id);
        if (!cancelled && history.length) setMessages(history);
      }
      setHistoryLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const copyMessage = async (index: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex((current) => (current === index ? null : current)), 1500);
    } catch {
      // Presse-papier indisponible (permissions navigateur) : on ignore silencieusement.
    }
  };

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || loading) return;
    const history = messages.slice(-8);
    setMessages((current) => [...current, { role: "user", content: question }]);
    setDraft("");
    setLoading(true);
    if (conversationId) void saveConversationMessage(conversationId, "user", question);
    try {
      const answer = await askEconomiaAssistant(question, history);
      setMessages((current) => [...current, { role: "assistant", content: answer }]);
      if (conversationId) void saveConversationMessage(conversationId, "assistant", answer);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Je ne peux pas répondre pour le moment.";
      setMessages((current) => [...current, { role: "assistant", content: message }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 18, scale: 0.97 }}
      className="fixed inset-x-2 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[70] flex h-[min(620px,calc(100dvh-7rem))] flex-col overflow-hidden rounded-[1.35rem] border border-stone-200 bg-[#faf9f4] shadow-2xl min-[380px]:inset-x-3 min-[380px]:rounded-[1.6rem] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[min(400px,calc(100vw-3rem))]"
      role="dialog"
      aria-label="Assistant IA Économia"
    >
      <div className="flex items-center gap-3 bg-emerald-950 px-5 py-4 text-white">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-lime-300 text-emerald-950"><Bot size={22} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-semibold">Éco Assistant</h2>
          <p className="flex items-center gap-1.5 text-[11px] text-white/60">
            <span className={`h-1.5 w-1.5 rounded-full ${isSupabaseConfigured ? "bg-lime-300" : "bg-amber-400"}`} />
            {isSupabaseConfigured ? "Assistant Éco (Groq)" : "Configuration requise"}
          </p>
        </div>
        <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10" aria-label="Fermer"><X size={18} /></button>
      </div>

      <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto p-4">
        {historyLoading && (
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-400">
            <LoaderCircle size={13} className="animate-spin" /> Chargement de l'historique...
          </div>
        )}
        {messages.map((message, index) => (
          <motion.div
            key={`${message.role}-${index}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`group relative max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "ml-auto rounded-br-sm bg-emerald-900 text-white" : "rounded-bl-sm bg-white text-stone-700 shadow-sm"}`}
          >
            {message.content}
            <button
              onClick={() => copyMessage(index, message.content)}
              aria-label="Copier ce message"
              className={`absolute -bottom-2 ${message.role === "user" ? "left-2" : "right-2"} grid h-6 w-6 place-items-center rounded-full border opacity-0 transition-opacity group-hover:opacity-100 ${message.role === "user" ? "border-white/30 bg-emerald-950 text-white" : "border-stone-200 bg-white text-stone-500"}`}
            >
              {copiedIndex === index ? <Check size={12} /> : <Copy size={12} />}
            </button>
          </motion.div>
        ))}
        {loading && (
          <div className="flex w-fit items-center gap-2 rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-xs font-semibold text-stone-500 shadow-sm">
            <LoaderCircle size={15} className="animate-spin text-emerald-700" /> Éco réfléchit...
          </div>
        )}
      </div>

      {messages.length === 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
          {["Améliore mon annonce", "Comment fixer mon prix ?", "Conseils pour vendre"].map((prompt) => (
            <button key={prompt} onClick={() => void send(prompt)} className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800">{prompt}</button>
          ))}
        </div>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
        className="flex gap-2 border-t border-stone-200 bg-white p-3"
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={1500}
          placeholder="Posez votre question..."
          className="min-w-0 flex-1 rounded-xl bg-stone-100 px-4 text-sm outline-none focus:ring-2 focus:ring-emerald-200"
        />
        <button disabled={loading || !draft.trim()} className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-950 text-white disabled:opacity-40" aria-label="Envoyer"><Send size={17} /></button>
      </form>
      <p className="bg-white px-4 pb-3 text-center text-[9px] text-stone-400">L'IA peut se tromper. Vérifiez les informations importantes.</p>
    </motion.div>
  );
}

function PublishEducationalVideoModal({
  onClose,
  onPublish,
}: {
  onClose: () => void;
  onPublish: (video: EducationalVideo) => Promise<void> | void;
}) {
  const [file, setFile] = useState<File | undefined>();
  const [previewUrl, setPreviewUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const chooseFile = (selectedFile: File | undefined) => {
    setError("");
    if (!selectedFile) return;
    if (!["video/mp4", "video/webm", "video/quicktime"].includes(selectedFile.type)) {
      setError("Format non accepté. Choisissez une vidéo MP4, WebM ou MOV.");
      return;
    }
    if (selectedFile.size > 50 * 1024 * 1024) {
      setError("La vidéo dépasse 50 Mo, limite adaptée à l'offre gratuite. Compressez-la avant de continuer.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file || !previewUrl) {
      setError("Ajoutez d'abord une vidéo éducative.");
      return;
    }
    const data = new FormData(event.currentTarget);
    setLoading(true);
    setError("");
    try {
      await onPublish({
        id: Date.now(),
        title: String(data.get("title")),
        description: String(data.get("description")),
        category: String(data.get("category")) as EducationalVideo["category"],
        level: String(data.get("level")) as EducationalVideo["level"],
        creator: "Votre activité",
        videoUrl: previewUrl,
        duration,
        views: 0,
        publishedAt: "À l'instant",
        status: "En attente",
        uploadFile: file,
      });
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : "La publication a échoué.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell onClose={onClose} label="Publier une vidéo éducative" wide>
      <form onSubmit={submit} className="grid lg:grid-cols-[1.05fr_0.95fr]">
        <div className="bg-emerald-950 p-5 pb-6 pt-10 text-white min-[380px]:p-7 sm:p-10 lg:min-h-[700px] lg:rounded-l-[2rem]">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-lime-300">Économia Media</p>
          <h2 className="mt-3 text-balance font-display text-3xl font-semibold sm:text-4xl">Partagez une compétence utile</h2>
          <p className="mt-3 text-sm leading-6 text-white/65">Publiez une vidéo claire, courte et orientée vers l'apprentissage ou une opportunité économique.</p>

          <label className="mt-7 block cursor-pointer overflow-hidden rounded-2xl border border-dashed border-white/30 bg-white/5 transition hover:bg-white/10">
            {previewUrl ? (
              <video
                src={previewUrl}
                controls
                playsInline
                preload="metadata"
                onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
                className="aspect-video w-full bg-black object-contain"
              />
            ) : (
              <span className="flex aspect-video flex-col items-center justify-center gap-3 px-5 text-center text-white/75">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-lime-300 text-emerald-950"><UploadCloud size={25} /></span>
                <span className="text-sm font-black">Choisir une vidéo</span>
                <span className="text-xs text-white/45">MP4, WebM ou MOV · 50 Mo maximum</span>
              </span>
            )}
            <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" onChange={(event) => chooseFile(event.target.files?.[0])} />
          </label>
          {file && (
            <div className="mt-3 flex items-center justify-between gap-3 text-xs text-white/55">
              <span className="min-w-0 truncate">{file.name}</span>
              <span className="shrink-0">{(file.size / 1024 / 1024).toFixed(1)} Mo · {formatDuration(duration)}</span>
            </div>
          )}
          <div className="mt-7 space-y-3 text-xs leading-5 text-white/60">
            <p className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-lime-300" /> Expliquez une idée concrète et vérifiable.</p>
            <p className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-lime-300" /> Évitez la musique, les images ou les contenus sans autorisation.</p>
            <p className="flex gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-lime-300" /> Chaque vidéo est vérifiée avant sa publication publique.</p>
          </div>
        </div>

        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8 min-[380px]:p-7 sm:p-10">
          <h3 className="font-display text-2xl font-semibold text-emerald-950">Informations pédagogiques</h3>
          <div className="mt-6 space-y-5">
            <label className="block text-sm font-semibold text-stone-700">
              Titre de la vidéo
              <input name="title" required minLength={5} maxLength={160} placeholder="Ex. Trouver ses premiers clients" className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" />
            </label>
            <label className="block text-sm font-semibold text-stone-700">
              Ce que l'utilisateur va apprendre
              <textarea name="description" required minLength={20} maxLength={3000} rows={4} placeholder="Présentez le problème traité et le résultat attendu." className="mt-2 w-full resize-none rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-stone-700">
                Catégorie
                <select name="category" className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700">
                  {videoCategories.slice(1).map((category) => <option key={category}>{category}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold text-stone-700">
                Niveau
                <select name="level" className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700">
                  <option>Débutant</option><option>Intermédiaire</option><option>Tous niveaux</option>
                </select>
              </label>
            </div>
          </div>
          {error && <p className="mt-4 rounded-xl bg-rose-50 p-3 text-xs font-bold leading-5 text-rose-700">{error}</p>}
          <button disabled={loading || !file} className="mt-7 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 py-4 text-sm font-black text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45">
            {loading ? <LoaderCircle size={18} className="animate-spin" /> : <Film size={18} />}
            {loading ? "Téléversement en cours..." : "Envoyer pour vérification"}
          </button>
          <p className="mt-3 text-center text-[10px] leading-4 text-stone-400">La vidéo devient publique après validation par un administrateur.</p>
        </div>
      </form>
    </ModalShell>
  );
}

// Détecte un lien Google Drive et le convertit en URL de lecteur intégrable
// (Drive refuse la lecture directe via une balise <video>, il faut son propre lecteur).
function getDriveEmbedUrl(url: string): string | null {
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

function VideoPlayerModal({ video, onClose, onShare }: { video: EducationalVideo; onClose: () => void; onShare: () => void }) {
  const driveEmbedUrl = getDriveEmbedUrl(video.videoUrl);
  return (
    <ModalShell onClose={onClose} label={video.title} wide>
      <div className="bg-black lg:rounded-t-[2rem]">
        {driveEmbedUrl ? (
          <iframe
            src={driveEmbedUrl}
            allow="autoplay"
            allowFullScreen
            className="aspect-video max-h-[70dvh] w-full"
            title={video.title}
          />
        ) : (
          <video src={video.videoUrl} poster={video.thumbnailUrl} controls autoPlay playsInline preload="metadata" className="aspect-video max-h-[70dvh] w-full object-contain" />
        )}
      </div>
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] min-[380px]:p-7 sm:p-10">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-emerald-700">
          <span>{video.category}</span><span>·</span><span>{video.level}</span><span>·</span><span>{formatDuration(video.duration)}</span>
        </div>
        <h2 className="mt-3 text-balance font-display text-3xl font-semibold leading-tight text-emerald-950 sm:text-4xl">{video.title}</h2>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-stone-600 sm:text-base">{video.description}</p>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-5">
          <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-emerald-950 text-xs font-black text-lime-300">{video.creator.slice(0, 2).toUpperCase()}</span><div><p className="text-sm font-bold">{video.creator}</p><p className="text-xs text-stone-400">{video.views.toLocaleString("fr-FR")} vues · {video.publishedAt}</p></div></div>
          <div className="flex gap-2"><button onClick={onShare} className="flex min-h-11 items-center gap-2 rounded-full border border-stone-200 px-5 text-xs font-black text-stone-600"><Share2 size={16} /> Partager</button><button className="flex min-h-11 items-center gap-2 rounded-full border border-stone-200 px-5 text-xs font-black text-stone-600"><Heart size={16} /> J'aime</button></div>
        </div>
      </div>
    </ModalShell>
  );
}

function EducationalVideoCard({ video, onOpen }: { video: EducationalVideo; onOpen: () => void }) {
  const driveEmbedUrl = getDriveEmbedUrl(video.videoUrl);
  return (
    <motion.article initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-30px" }} className="group min-w-0">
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
        </span>
        <span className="mt-4 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.13em] text-emerald-700"><BookOpen size={14} /> {video.category} · {video.level}</span>
        <span className="mt-2 line-clamp-2 text-lg font-black leading-snug text-stone-900 transition group-hover:text-emerald-800">{video.title}</span>
        <span className="mt-2 flex items-center justify-between gap-3 text-xs text-stone-500"><span className="truncate">{video.creator}</span><span className="shrink-0">{video.views.toLocaleString("fr-FR")} vues</span></span>
      </button>
    </motion.article>
  );
}

// Compteur animé (monte progressivement quand il entre dans l'écran).
// Utilisé sur l'accueil et le dashboard admin — toujours avec de vraies données.
function AnimatedCounter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [display, setDisplay] = useState("0");

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, value, {
      duration: 1.4,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v).toLocaleString("fr-FR")),
    });
    return () => controls.stop();
  }, [inView, value]);

  return <span ref={ref}>{display}{suffix}</span>;
}

// Section "Les acteurs" : parcours différent selon le profil, façon onglets.
// Contenu descriptif fixe (pas de chiffres) — sert à expliquer la plateforme
// aux visiteurs non connectés.
const ACTOR_JOURNEYS = [
  { id: "buyer", label: "Acheteur", icon: ShoppingCart, title: "Trouver ce dont vous avez besoin, en confiance", steps: ["Parcourez les annonces locales par catégorie ou recherche", "Payez via le porte-monnaie Ecocash, les fonds restent sécurisés", "Confirmez la réception avec un code, ou ouvrez un litige si besoin"] },
  { id: "seller", label: "Vendeur", icon: Store, title: "Vendre sans craindre les impayés", steps: ["Publiez votre offre en quelques minutes, photo et prix suffisent", "Recevez une commande : les fonds sont déjà sécurisés côté acheteur", "Expédiez, puis récupérez votre paiement après la période de protection"] },
  { id: "producer", label: "Producteur", icon: Sprout, title: "Vendre directement, sans intermédiaire", steps: ["Présentez votre production réelle, quantités et disponibilité", "Construisez votre réputation grâce aux avis vérifiés", "Développez une clientèle fidèle grâce à votre indice de confiance"] },
  { id: "provider", label: "Prestataire", icon: Briefcase, title: "Proposer vos services localement", steps: ["Décrivez votre service et votre zone d'intervention", "Échangez directement avec vos clients par message", "Renforcez votre crédibilité avec un badge de certification"] },
] as const;

function ActorsShowcase() {
  const [active, setActive] = useState(0);
  const actor = ACTOR_JOURNEYS[active];
  const Icon = actor.icon;
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
        <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-700">Les acteurs d'Économia</p>
        <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold leading-tight tracking-[-0.04em] text-emerald-950 sm:text-5xl">
          Un parcours simple, pour chaque profil.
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
                <JourneyIcon size={16} /> {journey.label}
              </button>
            );
          })}
        </div>

        <motion.div key={actor.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-8 grid gap-8 rounded-[1.75rem] bg-emerald-950 p-8 text-white sm:p-10 lg:grid-cols-[0.4fr_0.6fr] lg:items-center">
          <div>
            <span className="grid h-14 w-14 place-items-center rounded-full bg-lime-300 text-emerald-950"><Icon size={24} /></span>
            <h3 className="mt-5 font-display text-2xl font-semibold sm:text-3xl">{actor.title}</h3>
          </div>
          <ol className="space-y-4">
            {actor.steps.map((step, index) => (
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

// Bandeau de statistiques réelles (jamais de chiffres inventés — la section
// se contente d'afficher 0 avec un message adapté si la plateforme démarre).
function PlatformStatsBanner({ stats }: { stats: PlatformStats }) {
  const items = [
    { label: "Membres inscrits", value: stats.totalUsers },
    { label: "Annonces publiées", value: stats.totalListings },
    { label: "Catégories actives", value: Object.keys(stats.categoryCounts).length },
  ];
  return (
    <section className="px-4 sm:px-6 md:px-8 xl:px-12">
      <div className="mx-auto max-w-[1600px] overflow-hidden rounded-[1.75rem] bg-emerald-950 py-12 text-white sm:py-16">
        <div className="mx-auto grid max-w-4xl grid-cols-1 gap-8 px-6 sm:grid-cols-3">
          {items.map((item) => (
            <div key={item.label} className="text-center">
              <p className="font-display text-4xl font-black text-lime-300 sm:text-5xl"><AnimatedCounter value={item.value} /></p>
              <p className="mt-2 text-xs font-bold uppercase tracking-[0.14em] text-white/60">{item.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-[11px] text-white/40">Chiffres réels de la plateforme, mis à jour en continu.</p>
      </div>
    </section>
  );
}

// Témoignages réels (avis vérifiés existants) — la section ne s'affiche
// que si la plateforme a déjà de vrais avis à montrer.
function TestimonialsSection({ testimonials }: { testimonials: Testimonial[] }) {
  if (!testimonials.length) return null;
  return (
    <section className="bg-[#edf3ec] py-16 sm:py-20">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Ils utilisent Économia</p>
        <h2 className="mt-3 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Avis vérifiés de la communauté</h2>
        <div className="mt-9 grid gap-6 md:grid-cols-3">
          {testimonials.map((testimonial) => (
            <figure key={testimonial.id} className="rounded-2xl bg-white p-6 shadow-sm">
              <div className="flex gap-0.5 text-amber-500">
                {Array.from({ length: testimonial.rating }).map((_, index) => <Star key={index} size={14} fill="currentColor" />)}
              </div>
              <blockquote className="mt-4 font-display text-lg italic leading-relaxed text-stone-800">« {testimonial.quote} »</blockquote>
              <figcaption className="mt-5 border-t border-stone-200 pt-4">
                <p className="text-sm font-bold text-stone-900">{testimonial.reviewerName}</p>
                <p className="text-xs text-stone-400">{testimonial.meta} · Achat vérifié</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

// CTA final en double colonne (acheteurs / vendeurs), avec un message de
// confiance basé sur le vrai nombre d'utilisateurs — jamais un chiffre inventé.
function JoinSplitCTA({ totalUsers, onBuyerClick, onSellerClick }: { totalUsers: number; onBuyerClick: () => void; onSellerClick: () => void }) {
  const trustLine = totalUsers >= 20
    ? `Déjà ${totalUsers.toLocaleString("fr-FR")} membres sur Économia`
    : "Rejoignez les tout premiers membres d'Économia";
  return (
    <section className="mx-4 mb-24 overflow-hidden rounded-[1.5rem] sm:mx-6 sm:rounded-[2rem] md:mx-8 xl:mx-12">
      <div className="grid md:grid-cols-2">
        <div className="bg-lime-300 p-8 sm:p-12">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-emerald-800">Vous cherchez un produit ou un service ?</p>
          <h3 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-emerald-950 sm:text-4xl">Trouvez-le près de chez vous.</h3>
          <ul className="mt-6 space-y-3 text-sm font-semibold text-emerald-950">
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0" /> Paiement sécurisé, fonds bloqués jusqu'à réception</li>
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0" /> Litiges examinés équitablement, jamais automatiques</li>
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0" /> Profils avec indice de confiance et avis vérifiés</li>
          </ul>
          <button onClick={onBuyerClick} className="mt-7 flex items-center gap-2 rounded-full bg-emerald-950 px-6 py-3.5 text-sm font-black text-white transition hover:bg-emerald-800">
            Créer mon compte acheteur <ArrowRight size={16} />
          </button>
        </div>
        <div className="bg-emerald-950 p-8 text-white sm:p-12">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-lime-300">Vous avez un produit ou un savoir-faire ?</p>
          <h3 className="mt-4 font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">Faites-le connaître.</h3>
          <ul className="mt-6 space-y-3 text-sm font-semibold text-white/85">
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0 text-lime-300" /> Publication gratuite, en quelques minutes</li>
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0 text-lime-300" /> Paiement garanti dès la commande confirmée</li>
            <li className="flex items-start gap-2"><Check size={16} className="mt-0.5 shrink-0 text-lime-300" /> Un profil public qui valorise votre réputation</li>
          </ul>
          <button onClick={onSellerClick} className="mt-7 flex items-center gap-2 rounded-full bg-lime-300 px-6 py-3.5 text-sm font-black text-emerald-950 transition hover:bg-lime-200">
            Créer mon compte vendeur <ArrowRight size={16} />
          </button>
        </div>
      </div>
      <p className="mt-6 text-center text-xs font-semibold text-stone-500">{trustLine}</p>
    </section>
  );
}

// ------------------------------------------------------------------
// Ma page : chaque compte a désormais automatiquement sa page (créée à l'inscription,
// voir migration 202608280004). Reste ici le tableau de bord avec vraies statistiques.
// ------------------------------------------------------------------

// Une publication (photo/vidéo) avec ses commentaires, dépliables au clic.
function BusinessPostCard({ post, canDelete, onDeleted }: { post: BusinessPost; canDelete: boolean; onDeleted: () => void }) {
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

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <div className="flex items-start justify-between gap-2">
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
      {post.content && <p className="mt-3 text-sm leading-6 text-stone-700">{post.content}</p>}
      {post.mediaUrl && post.mediaType === "image" && <img src={post.mediaUrl} alt="" className="mt-3 max-h-96 w-full rounded-xl object-cover" />}
      {post.mediaUrl && post.mediaType === "video" && <video src={post.mediaUrl} controls playsInline className="mt-3 max-h-96 w-full rounded-xl bg-black" />}

      <button onClick={openComments} className="mt-3 flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-emerald-800">
        <MessageCircle size={14} /> {post.commentsCount > 0 ? `${post.commentsCount} commentaire${post.commentsCount > 1 ? "s" : ""}` : "Commenter"}
      </button>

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
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Écrire un commentaire..." className="min-w-0 flex-1 rounded-full border border-stone-200 px-3 py-2 text-xs outline-none focus:border-emerald-700" />
            <button disabled={posting || !draft.trim()} onClick={submitComment} className="rounded-full bg-emerald-950 px-4 py-2 text-xs font-black text-white disabled:opacity-50">Envoyer</button>
          </div>
        </div>
      )}
    </div>
  );
}

// Formulaire de nouvelle publication (texte + photo ou vidéo).
function NewPostComposer({ businessId, onPosted }: { businessId: string; onPosted: () => void }) {
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ url: string; type: "image" | "video" } | null>(null);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");

  const chooseFile = (selected: File | undefined) => {
    if (!selected) return;
    const isVideo = selected.type.startsWith("video/");
    const isImage = selected.type.startsWith("image/");
    if (!isVideo && !isImage) { setError("Choisissez une image ou une vidéo."); return; }
    if (isVideo && selected.size > 50 * 1024 * 1024) { setError("La vidéo dépasse 50 Mo."); return; }
    setError("");
    setFile(selected);
    setPreview({ url: URL.createObjectURL(selected), type: isVideo ? "video" : "image" });
  };

  const publish = async () => {
    setPosting(true);
    setError("");
    try {
      let mediaUrl: string | undefined;
      let mediaType: "image" | "video" | undefined;
      if (file && preview) {
        mediaUrl = await uploadBusinessMedia("business-posts", file);
        mediaType = preview.type;
      }
      await createBusinessPost({ businessId, content: content.trim() || undefined, mediaUrl, mediaType });
      setContent("");
      setFile(null);
      setPreview(null);
      onPosted();
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : "Publication impossible.");
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={2} placeholder="Partagez une nouveauté, une photo de vos produits..." className="w-full resize-none rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
      {preview && (
        <div className="relative mt-3">
          {preview.type === "image" ? <img src={preview.url} alt="" className="max-h-64 w-full rounded-xl object-cover" /> : <video src={preview.url} controls className="max-h-64 w-full rounded-xl bg-black" />}
          <button onClick={() => { setFile(null); setPreview(null); }} className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white"><X size={14} /></button>
        </div>
      )}
      {error && <p className="mt-2 text-xs font-bold text-rose-700">{error}</p>}
      <div className="mt-3 flex items-center justify-between">
        <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-emerald-800">
          <ImagePlus size={16} /> Photo ou vidéo
          <input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" className="sr-only" onChange={(e) => chooseFile(e.target.files?.[0])} />
        </label>
        <button disabled={posting || (!content.trim() && !file)} onClick={publish} className="flex items-center gap-2 rounded-full bg-emerald-950 px-5 py-2 text-xs font-black text-white disabled:opacity-50">
          {posting && <LoaderCircle size={14} className="animate-spin" />} Publier
        </button>
      </div>
    </div>
  );
}

function BusinessDashboard({ business, onUpdated }: { business: BusinessProfile; onUpdated: (business: BusinessProfile) => void }) {
  const [stats, setStats] = useState<BusinessStats | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editDraft, setEditDraft] = useState({ description: business.description ?? "", phone: business.phone ?? "", email: business.email ?? "" });
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [posts, setPosts] = useState<BusinessPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [currentBusiness, setCurrentBusiness] = useState(business);

  const refreshPosts = () => {
    setPostsLoading(true);
    fetchBusinessPosts(currentBusiness.id).then(setPosts).finally(() => setPostsLoading(false));
  };

  useEffect(() => {
    fetchBusinessStats().then(setStats).catch(() => setErrorMessage("Statistiques indisponibles pour le moment."));
    refreshPosts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uploadImage = async (kind: "logo" | "cover", file: File | undefined) => {
    if (!file) return;
    kind === "logo" ? setUploadingLogo(true) : setUploadingCover(true);
    try {
      const url = await uploadBusinessMedia("businesses", file);
      await updateBusinessImages(currentBusiness.id, kind === "logo" ? { logoUrl: url } : { coverUrl: url });
      const updated = { ...currentBusiness, [kind === "logo" ? "logoUrl" : "coverUrl"]: url };
      setCurrentBusiness(updated);
      onUpdated(updated);
    } catch {
      setErrorMessage("Le téléversement de l'image a échoué.");
    } finally {
      kind === "logo" ? setUploadingLogo(false) : setUploadingCover(false);
    }
  };

  const saveEdits = async () => {
    setSaving(true);
    setErrorMessage("");
    try {
      await updateBusiness(business.id, editDraft);
      onUpdated({ ...business, ...editDraft });
      setEditOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Mise à jour impossible.");
    } finally {
      setSaving(false);
    }
  };

  const metricCards = stats ? [
    { label: "Annonces actives", value: stats.activeListings, icon: Store },
    { label: "Commandes en cours", value: stats.pendingOrders, icon: PackageCheck },
    { label: "Ventes terminées", value: stats.completedOrders, icon: Check },
    { label: "Chiffre d'affaires reçu", value: stats.totalRevenue, icon: ShoppingCart, isCurrency: true },
  ] : [];

  return (
    <div>
      {/* Couverture cliquable */}
      <label className="group relative block h-32 w-full cursor-pointer overflow-hidden rounded-2xl bg-emerald-100 sm:h-40">
        {currentBusiness.coverUrl && <img src={currentBusiness.coverUrl} alt="" className="h-full w-full object-cover" />}
        <span className="absolute inset-0 flex items-center justify-center gap-2 bg-black/0 text-xs font-black text-white opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100">
          {uploadingCover ? <LoaderCircle size={16} className="animate-spin" /> : <><ImagePlus size={16} /> Changer la couverture</>}
        </span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => uploadImage("cover", e.target.files?.[0])} />
      </label>

      <div className="-mt-8 flex flex-col gap-5 px-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-end gap-4">
          <label className="group relative block h-20 w-20 cursor-pointer overflow-hidden rounded-2xl border-4 border-white bg-emerald-100 shadow-md">
            {currentBusiness.logoUrl ? <img src={currentBusiness.logoUrl} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-emerald-800"><Briefcase size={22} /></span>}
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/40 group-hover:opacity-100">
              {uploadingLogo ? <LoaderCircle size={14} className="animate-spin text-white" /> : <ImagePlus size={16} className="text-white" />}
            </span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => uploadImage("logo", e.target.files?.[0])} />
          </label>
          <div className="pb-1">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-2xl font-semibold text-emerald-950">{currentBusiness.name}</h2>
              {currentBusiness.isVerified && <ShieldCheck size={17} className="text-emerald-700" />}
            </div>
            <p className="text-xs text-stone-500">{currentBusiness.sector || "Secteur non renseigné"} · {currentBusiness.city || "Ville non renseignée"}</p>
          </div>
        </div>
        <button onClick={() => setEditOpen((current) => !current)} className="flex w-fit items-center gap-2 rounded-full border border-stone-200 px-4 py-2.5 text-xs font-bold text-stone-600">
          <Settings size={15} /> Modifier
        </button>
      </div>

      {editOpen && (
        <div className="mt-5 space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
          <label className="block text-xs font-bold text-stone-600">Description
            <textarea value={editDraft.description} onChange={(e) => setEditDraft((d) => ({ ...d, description: e.target.value }))} rows={3} className="mt-1 w-full resize-none rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-bold text-stone-600">Téléphone
              <input value={editDraft.phone} onChange={(e) => setEditDraft((d) => ({ ...d, phone: e.target.value }))} className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
            </label>
            <label className="block text-xs font-bold text-stone-600">E-mail
              <input value={editDraft.email} onChange={(e) => setEditDraft((d) => ({ ...d, email: e.target.value }))} className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-700" />
            </label>
          </div>
          {errorMessage && <p className="text-xs font-bold text-rose-700">{errorMessage}</p>}
          <div className="flex gap-2">
            <button disabled={saving} onClick={saveEdits} className="flex items-center gap-2 rounded-full bg-emerald-950 px-4 py-2 text-xs font-black text-white disabled:opacity-50">
              {saving && <LoaderCircle size={14} className="animate-spin" />} Enregistrer
            </button>
            <button onClick={() => setEditOpen(false)} className="rounded-full px-4 py-2 text-xs font-bold text-stone-500">Annuler</button>
          </div>
        </div>
      )}

      {business.description && !editOpen && <p className="mt-4 max-w-2xl text-sm leading-6 text-stone-600">{business.description}</p>}

      <p className="mt-8 text-xs font-black uppercase tracking-[0.14em] text-emerald-700">Tableau de bord (données réelles)</p>
      {!stats ? (
        <div className="py-10 text-center"><LoaderCircle size={20} className="mx-auto animate-spin text-stone-400" /></div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metricCards.map(({ label, value, icon: Icon, isCurrency }) => (
            <div key={label} className="rounded-2xl border border-stone-200 bg-white p-5">
              <Icon size={18} className="text-emerald-700" />
              <p className="mt-5 text-2xl font-black text-emerald-950">
                {isCurrency ? formatPrice(value) : <AnimatedCounter value={value} />}
              </p>
              <p className="mt-1 text-xs font-semibold text-stone-500">{label}</p>
            </div>
          ))}
          <div className="rounded-2xl bg-emerald-950 p-5 text-white sm:col-span-2 lg:col-span-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-lime-300">Réputation</p>
                <p className="mt-2 flex items-center gap-2 font-display text-2xl font-semibold">
                  {stats.reviewsCount > 0 ? (
                    <>
                      <Star size={20} fill="currentColor" className="text-amber-400" /> {stats.averageRating.toFixed(1)}/5
                      <span className="text-sm font-normal text-white/60">({stats.reviewsCount} avis)</span>
                    </>
                  ) : "Pas encore d'avis"}
                </p>
              </div>
              <ShieldCheck size={28} className="text-lime-300/60" />
            </div>
          </div>
        </div>
      )}

      <div className="mt-10">
        <p className="text-xs font-black uppercase tracking-[0.14em] text-emerald-700">Publications</p>
        <p className="mt-1 text-xs text-stone-400">Partagez des photos, vidéos ou actualités — visibles sur votre vitrine publique.</p>
        <div className="mt-4">
          <NewPostComposer businessId={currentBusiness.id} onPosted={refreshPosts} />
        </div>
        <div className="mt-4 space-y-4">
          {postsLoading ? (
            <div className="py-8 text-center"><LoaderCircle size={18} className="mx-auto animate-spin text-stone-400" /></div>
          ) : posts.length ? (
            posts.map((post) => (
              <BusinessPostCard
                key={post.id}
                post={post}
                canDelete
                onDeleted={() => { void deleteBusinessPost(post.id).then(refreshPosts); }}
              />
            ))
          ) : (
            <p className="py-6 text-center text-sm text-stone-400">Aucune publication pour l'instant.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// Chaque compte a désormais systématiquement sa page (créée automatiquement à l'inscription
// par le trigger on_profile_created_business) : plus d'étape de création séparée, seulement
// le tableau de bord. Le seul cas où business reste absent est une vraie erreur réseau.
function BusinessSpaceModal({ onClose }: { onClose: () => void }) {
  const [business, setBusiness] = useState<BusinessProfile | null | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState("");

  const load = () => {
    setBusiness(undefined);
    setErrorMessage("");
    fetchMyBusiness()
      .then(setBusiness)
      .catch(() => setErrorMessage("Impossible de charger votre page pour le moment."));
  };

  useEffect(load, []);

  return (
    <ModalShell onClose={onClose} label="Ma page" wide>
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-7 sm:p-10">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Ma page Économia</p>
        {business === undefined && !errorMessage ? (
          <div className="py-20 text-center"><LoaderCircle size={22} className="mx-auto animate-spin text-stone-400" /></div>
        ) : business ? (
          <BusinessDashboard business={business} onUpdated={setBusiness} />
        ) : (
          <div className="py-20 text-center text-sm text-stone-500">
            {errorMessage || "Votre page n'est pas disponible pour le moment."}
            <button onClick={load} className="mt-4 block w-full text-xs font-bold text-emerald-800 hover:underline">Réessayer</button>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

function ProductCard({
  product,
  favorite,
  onFavorite,
  onOpen,
  index,
}: {
  product: Product;
  favorite: boolean;
  onFavorite: () => void;
  onOpen: () => void;
  index: number;
}) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.07, 0.28) }}
      className="group min-w-0"
    >
      <div className="relative mb-4 aspect-[4/3] overflow-hidden rounded-[1.4rem] bg-stone-200">
        <button
          type="button"
          onClick={onOpen}
          className="block h-full w-full cursor-pointer overflow-hidden"
          aria-label={`Voir ${product.title}`}
        >
          <img
            src={product.image}
            alt={product.title}
            className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
            loading="lazy"
            decoding="async"
          />
        </button>
        <button
          type="button"
          onClick={onFavorite}
          aria-label={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
          className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-emerald-950 shadow-sm backdrop-blur transition hover:scale-105"
        >
          <Heart size={19} fill={favorite ? "currentColor" : "none"} />
        </button>
      </div>
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <div className="mb-1.5 flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-700">
          <span>{product.category}</span>
          <span className="flex items-center gap-1 font-medium normal-case tracking-normal text-stone-500">
            <Star size={13} fill="currentColor" className="text-amber-500" />
            {product.rating || "Nouveau"}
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

function ModalShell({
  children,
  onClose,
  label,
  wide = false,
}: {
  children: ReactNode;
  onClose: () => void;
  label: string;
  wide?: boolean;
}) {
  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-end justify-center overflow-hidden bg-emerald-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4 lg:p-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <motion.div
        initial={{ opacity: 0, y: 32, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 340, damping: 30 }}
        className={`relative max-h-[calc(100dvh-env(safe-area-inset-top))] w-full overflow-y-auto overscroll-contain rounded-t-[1.5rem] bg-[#faf9f4] shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-[2rem] ${
          wide ? "max-w-5xl" : "max-w-xl"
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-stone-700 shadow-sm backdrop-blur transition hover:bg-white"
          aria-label="Fermer"
        >
          <X size={20} />
        </button>
        {children}
      </motion.div>
    </motion.div>
  );
}

function AuthModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (input: { name: string; email: string; password: string; role: string; mode: "register" | "login" }) => Promise<void> | void;
}) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [role, setRole] = useState("Acheteur");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setLoading(true);
    setError("");
    try {
      await onSuccess({
        name: String(data.get("name") || "Membre Économia"),
        email: String(data.get("contact")),
        password: String(data.get("password")),
        role,
        mode,
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Impossible de vous connecter.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell onClose={onClose} label="Créer un compte Économia">
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-6 min-[380px]:pt-10 sm:p-10">
        <Logo />
        <div className="mt-9 flex border-b border-stone-200">
          {(["register", "login"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setMode(item)}
              className={`relative flex-1 pb-3 text-sm font-bold ${
                mode === item ? "text-emerald-950" : "text-stone-400"
              }`}
            >
              {item === "register" ? "Créer un compte" : "Se connecter"}
              {mode === item && (
                <motion.span
                  layoutId="auth-tab"
                  className="absolute inset-x-0 -bottom-px h-0.5 bg-emerald-800"
                />
              )}
            </button>
          ))}
        </div>
        <div className="mt-7">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-emerald-950">
            {mode === "register" ? "Rejoignez l'économie locale" : "Heureux de vous revoir"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            {mode === "register"
              ? "Créez votre profil gratuitement. Vous pourrez acheter, vendre ou proposer vos services."
              : "Retrouvez vos favoris, messages et publications."}
          </p>
        </div>

        <form onSubmit={submit} className="mt-7 space-y-4">
          {mode === "register" && (
            <>
              <label className="block text-sm font-semibold text-stone-700">
                Votre nom
                <input
                  name="name"
                  required
                  placeholder="Ex. Amina N."
                  className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
                />
              </label>
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-stone-700">Votre objectif principal</legend>
                <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
                  {["Acheteur", "Vendeur", "Producteur"].map((item) => (
                    <button
                      type="button"
                      key={item}
                      onClick={() => setRole(item)}
                      className={`rounded-xl border px-2 py-3 text-xs font-bold transition ${
                        role === item
                          ? "border-emerald-800 bg-emerald-50 text-emerald-900"
                          : "border-stone-200 bg-white text-stone-500 hover:border-stone-300"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <label className="block text-sm font-semibold text-stone-700">
            Adresse e-mail
            <input
              name="contact"
              type="email"
              required
              placeholder="nom@exemple.com"
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <label className="block text-sm font-semibold text-stone-700">
            Mot de passe
            <input
              type="password"
              name="password"
              minLength={6}
              required
              placeholder="6 caractères minimum"
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          {error && <p className="text-xs font-bold text-rose-700">{error}</p>}
          <button disabled={loading} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 py-4 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60">
            {loading ? <LoaderCircle size={17} className="animate-spin" /> : mode === "register" ? "Créer mon compte gratuit" : "Me connecter"}
            {!loading && <ArrowRight size={17} />}
          </button>
          <p className="text-center text-xs leading-5 text-stone-400">
            En continuant, vous acceptez les conditions d'utilisation d'Économia.
          </p>
        </form>
      </div>
    </ModalShell>
  );
}

function PublishModal({
  onClose,
  onPublish,
}: {
  onClose: () => void;
  onPublish: (product: Product) => void;
}) {
  const [preview, setPreview] = useState("");
  const [uploadFile, setUploadFile] = useState<File | undefined>();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(categories[1]?.name ?? "");
  const [price, setPrice] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<ListingVerification | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Toute modification d'un champ invalide la dernière vérification :
  // on ne veut jamais montrer un feedback IA périmé sur du texte qui a changé depuis.
  const invalidateVerification = () => { if (verification) setVerification(null); };

  const runVerification = async () => {
    setVerifyError(null);
    if (!title.trim() || !description.trim() || !price) {
      setVerifyError("Remplissez au moins le titre, le prix et la description avant de vérifier.");
      return;
    }
    setVerifying(true);
    try {
      const result = await verifyListingDraft({
        title: title.trim(),
        description: description.trim(),
        category,
        location: location.trim(),
        price: Number(price),
      });
      setVerification(result);
    } catch (e) {
      setVerifyError(e instanceof Error ? e.message : "Vérification impossible pour le moment.");
    } finally {
      setVerifying(false);
    }
  };

  const applySuggestion = (field: string, value: string | null) => {
    if (!value) return;
    if (field === "title") setTitle(value);
    else if (field === "description") setDescription(value);
    else if (field === "location") setLocation(value);
    else if (field === "category") setCategory(value);
    else if (field === "price") {
      const numeric = Number(value.replace(/[^\d]/g, ""));
      if (numeric > 0) setPrice(String(numeric));
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onPublish({
      id: Date.now(),
      title,
      category: category as Category,
      price: Number(price),
      location,
      seller: "Votre boutique",
      rating: 0,
      reviews: 0,
      image:
        preview ||
        "https://images.pexels.com/photos/20164065/pexels-photo-20164065.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
      verified: false,
      description,
      availability: "Nouvelle publication",
      status: "En attente",
      uploadFile,
    });
  };

  const isReady = verification?.status === "ok";

  return (
    <ModalShell onClose={onClose} label="Publier une offre">
      <form onSubmit={submit} className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-6 min-[380px]:pt-10 sm:p-10">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Publication rapide</span>
        <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-emerald-950">
          Présentez votre offre
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          Une photo claire, un prix et une localisation suffisent pour commencer.
        </p>

        <label className="mt-7 block cursor-pointer overflow-hidden rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/60 transition hover:bg-emerald-50">
          {preview ? (
            <img src={preview} alt="Aperçu de l'offre" className="h-48 w-full object-cover" />
          ) : (
            <span className="flex h-40 flex-col items-center justify-center gap-2 text-emerald-800">
              <ImagePlus size={27} />
              <span className="text-sm font-bold">Ajouter une photo</span>
              <span className="text-xs text-stone-500">JPG ou PNG</span>
            </span>
          )}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                setUploadFile(file);
                setPreview(URL.createObjectURL(file));
              }
            }}
          />
        </label>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-stone-700 sm:col-span-2">
            Titre de l'offre
            <input
              name="title"
              required
              value={title}
              onChange={(e) => { setTitle(e.target.value); invalidateVerification(); }}
              placeholder="Ex. Miel naturel de l'Ouest"
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <label className="text-sm font-semibold text-stone-700">
            Catégorie
            <select
              name="category"
              value={category}
              onChange={(e) => { setCategory(e.target.value); invalidateVerification(); }}
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700"
            >
              {categories.slice(1).map((item) => (
                <option key={item.name}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold text-stone-700">
            Prix en FCFA
            <input
              name="price"
              type="number"
              min="0"
              required
              value={price}
              onChange={(e) => { setPrice(e.target.value); invalidateVerification(); }}
              placeholder="15000"
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <label className="text-sm font-semibold text-stone-700 sm:col-span-2">
            Localisation
            <input
              name="location"
              required
              value={location}
              onChange={(e) => { setLocation(e.target.value); invalidateVerification(); }}
              placeholder="Ville ou À distance"
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <label className="text-sm font-semibold text-stone-700 sm:col-span-2">
            Description
            <textarea
              name="description"
              required
              rows={3}
              value={description}
              onChange={(e) => { setDescription(e.target.value); invalidateVerification(); }}
              placeholder="Décrivez simplement le produit, le service et sa disponibilité."
              className="mt-2 w-full resize-none rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
        </div>

        {/* Bouton de vérification — sur demande uniquement, jamais automatique (coût + confort du vendeur) */}
        <button
          type="button"
          onClick={runVerification}
          disabled={verifying}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-emerald-700 bg-white px-5 py-3.5 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-50"
        >
          <WandSparkles size={16} /> {verifying ? "Analyse en cours..." : "Vérifier mon annonce"}
        </button>

        {verifyError && <p className="mt-2 text-sm font-semibold text-rose-600">{verifyError}</p>}

        {verification && (
          <div className={`mt-4 rounded-2xl border p-4 ${isReady ? "border-emerald-300 bg-emerald-50" : "border-amber-300 bg-amber-50"}`}>
            <div className="flex items-center justify-between">
              <p className={`text-sm font-black ${isReady ? "text-emerald-800" : "text-amber-800"}`}>
                Score : {verification.score}/100 {isReady ? "— Prête à publier" : "— À améliorer"}
              </p>
            </div>
            <p className="mt-1 text-xs text-stone-600">{verification.reason}</p>

            {verification.issues.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-stone-700">
                {verification.issues.map((issue, i) => (
                  <li key={i}>• {issue}</li>
                ))}
              </ul>
            )}

            {verification.suggestions.length > 0 && (
              <div className="mt-3 space-y-2">
                {verification.suggestions.map((s, i) => (
                  <div key={i} className="flex items-center justify-between gap-3 rounded-xl bg-white p-2.5">
                    <p className="text-xs text-stone-700">{s.message}</p>
                    {s.suggestedValue && (
                      <button
                        type="button"
                        onClick={() => applySuggestion(s.field, s.suggestedValue)}
                        className="shrink-0 rounded-full bg-emerald-950 px-3 py-1.5 text-[11px] font-bold text-lime-300"
                      >
                        Appliquer
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-4 text-sm font-bold transition ${
            isReady ? "bg-emerald-600 text-white hover:bg-emerald-500" : "bg-emerald-950 text-white hover:bg-emerald-800"
          }`}
        >
          <Check size={17} /> Publier mon offre
        </button>
      </form>
    </ModalShell>
  );
}

function ProductModal({
  product,
  favorite,
  onFavorite,
  onClose,
  onContact,
  onOrder,
  onReport,
  onShare,
  onOpenSellerProfile,
}: {
  product: Product;
  favorite: boolean;
  onFavorite: () => void;
  onClose: () => void;
  onContact: () => void;
  onOrder: () => void;
  onReport: () => void;
  onShare: () => void;
  onOpenSellerProfile: () => void;
}) {
  return (
    <ModalShell onClose={onClose} label={product.title} wide>
      <div className="grid lg:grid-cols-[1.08fr_0.92fr]">
        <div className="h-[min(42dvh,380px)] min-h-[250px] overflow-hidden bg-stone-200 sm:h-[420px] lg:h-auto lg:min-h-[640px] lg:rounded-l-[2rem]">
          <img src={product.image} alt={product.title} className="h-full w-full object-cover" />
        </div>
        <div className="flex flex-col p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8 min-[380px]:p-6 min-[380px]:pt-9 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
            <span>{product.category}</span>
            <span className="h-1 w-1 rounded-full bg-emerald-300" />
            <span className="flex items-center gap-1 text-stone-500">
              <MapPin size={12} /> {product.location}
            </span>
          </div>
          <h2 className="mt-4 text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-emerald-950 sm:text-4xl">
            {product.title}
          </h2>
          <p className="mt-4 font-display text-2xl font-semibold text-stone-900">
            {formatPrice(product.price)}
            <span className="font-sans text-sm font-medium text-stone-500">{product.unit}</span>
          </p>
          <p className="mt-6 leading-7 text-stone-600">{product.description}</p>

          <div className="mt-7 flex items-center gap-3 border-y border-stone-200 py-5">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-emerald-800">
              <Store size={21} />
            </div>
            <div className="min-w-0 flex-1">
              <button type="button" onClick={onOpenSellerProfile} className="flex items-center gap-1.5 font-bold text-stone-900 hover:text-emerald-800 hover:underline">
                <span className="truncate">{product.seller}</span>
                {product.verified && <ShieldCheck size={16} className="shrink-0 text-emerald-700" />}
              </button>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500">
                <span className="flex items-center gap-1">
                  <Star size={13} fill="currentColor" className="text-amber-500" />
                  {product.rating || "Nouveau vendeur"}
                  {product.reviews > 0 && ` · ${product.reviews} avis`}
                </span>
                {product.trustScore !== undefined && (
                  <span className="flex items-center gap-1 font-semibold text-emerald-800" title="Indice de confiance Économia (0-100)">
                    <ShieldCheck size={12} /> {product.trustScore.toFixed(0)}/100
                  </span>
                )}
              </p>
              {product.badges && product.badges.length > 0 && (
                <span className="mt-1.5 flex flex-wrap gap-1.5">{product.badges.map((badge) => <TrustBadge key={badge} label={badge} />)}</span>
              )}
            </div>
            <button onClick={onOpenSellerProfile} className="text-sm font-bold text-emerald-800 hover:underline">Voir la boutique</button>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><PackageCheck size={18} /> {product.availability}</span>
            <button type="button" onClick={onShare} className="flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-stone-200 px-4 text-xs font-black text-stone-600 hover:border-emerald-300"><Share2 size={15} /> Partager</button>
          </div>

          <div className="mt-auto grid gap-3 pt-8 sm:grid-cols-[1fr_auto]">
            <button
              type="button"
              onClick={onContact}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 py-4 text-sm font-bold text-white transition hover:bg-emerald-800"
            >
              <MessageCircle size={18} /> Contacter le vendeur
            </button>
            <button
              type="button"
              onClick={onFavorite}
              className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-5 py-4 text-sm font-bold text-stone-700 transition hover:border-emerald-300"
              aria-label={favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
            >
              <Heart size={18} fill={favorite ? "currentColor" : "none"} />
              <span className="sm:hidden">{favorite ? "Enregistré" : "Enregistrer"}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onOrder}
            className="mt-3 text-center text-xs font-bold text-emerald-800 hover:underline"
          >
            Envoyer une demande de réservation
          </button>
          <button
            type="button"
            onClick={onReport}
            className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-stone-400 hover:text-rose-700"
          >
            <Flag size={13} /> Signaler cette offre
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function MessagesModal({
  onClose,
  initialListingId,
  initialSellerName,
  onSent,
}: {
  onClose: () => void;
  initialListingId?: string;
  initialSellerName?: string;
  onSent: () => void;
}) {
  // Sans Supabase configuré (mode démo), on garde un fil local factice.
  const [demoSeller] = useState(initialSellerName || "Ferme Mboa Vert");
  const [demoMessages, setDemoMessages] = useState<string[]>([]);

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [thread, setThread] = useState<MessageRow[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let cancelled = false;
    (async () => {
      const { data: authData } = await supabase.auth.getUser();
      if (cancelled) return;
      setCurrentUserId(authData.user?.id ?? null);
      if (!authData.user) { setLoading(false); return; }

      let targetId: string | null = null;
      if (initialListingId) {
        try {
          targetId = await startConversationForListing(initialListingId);
        } catch (error) {
          console.error("Impossible de démarrer la conversation :", error);
        }
      }

      try {
        const list = await fetchConversations();
        if (cancelled) return;
        setConversations(list);
        setActiveId(targetId || list[0]?.id || null);
      } catch (error) {
        console.error("Erreur chargement des conversations :", error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [initialListingId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !activeId) { setThread([]); return; }
    let cancelled = false;
    void fetchMessages(activeId).then((rows) => { if (!cancelled) setThread(rows); });
    void markConversationRead(activeId).then(() => {
      setConversations((current) => current.map((c) => (c.id === activeId ? { ...c, unreadCount: 0 } : c)));
    });

    const channel = supabase
      .channel(`messages:${activeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${activeId}` },
        (payload) => {
          const row = payload.new as { id: string; conversation_id: string; sender_id: string; body: string; created_at: string };
          setThread((current) => (current.some((m) => m.id === row.id) ? current : [
            ...current,
            { id: row.id, conversationId: row.conversation_id, senderId: row.sender_id, body: row.body, createdAt: row.created_at },
          ]));
        },
      )
      .subscribe();

    return () => { cancelled = true; void supabase?.removeChannel(channel); };
  }, [activeId]);

  const activeConversation = conversations.find((c) => c.id === activeId);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = String(data.get("message") || "").trim();
    if (!body) return;
    event.currentTarget.reset();

    if (!isSupabaseConfigured) {
      setDemoMessages((current) => [...current, body]);
      onSent();
      return;
    }
    if (!activeId || sending) return;
    setSending(true);
    try {
      await sendMessageToConversation(activeId, body);
      onSent();
    } catch (error) {
      console.error("Erreur envoi message :", error);
    } finally {
      setSending(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <ModalShell onClose={onClose} label="Messagerie Économia" wide>
        <div className="grid h-[calc(100dvh-env(safe-area-inset-top))] min-h-0 sm:h-[min(720px,calc(100dvh-2rem))] md:grid-cols-[250px_1fr] lg:grid-cols-[280px_1fr]">
          <aside className="hidden border-r border-stone-200 p-6 pt-9 md:block">
            <h2 className="font-display text-2xl font-semibold text-emerald-950">Messages</h2>
            <div className="mt-7 space-y-2">
              <div className="flex w-full items-center gap-3 rounded-xl bg-emerald-100 p-3 text-left">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-300">
                  {demoSeller.slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-stone-800">{demoSeller}</span>
                  <span className="block truncate text-xs text-stone-500">Mode démonstration (hors ligne)</span>
                </span>
              </div>
            </div>
          </aside>
          <div className="flex min-h-0 flex-col p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-8 sm:p-6 lg:p-8">
            <div className="flex items-center gap-3 border-b border-stone-200 pb-5 pr-12">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-300">
                {demoSeller.slice(0, 2).toUpperCase()}
              </span>
              <div>
                <h3 className="font-bold text-stone-900">{demoSeller}</h3>
                <p className="flex items-center gap-1 text-xs text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Répond généralement en 1 h
                </p>
              </div>
            </div>
            <div className="no-scrollbar flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-y-auto py-5 sm:py-6">
              <div className="max-w-[82%] self-start rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-sm leading-6 text-stone-700 shadow-sm">
                Bonjour, merci pour votre intérêt. Comment pouvons-nous vous aider ?
              </div>
              {demoMessages.map((message, index) => (
                <motion.div
                  key={`${message}-${index}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="max-w-[82%] self-end rounded-2xl rounded-br-sm bg-emerald-900 px-4 py-3 text-sm leading-6 text-white"
                >
                  {message}
                </motion.div>
              ))}
            </div>
            <form onSubmit={submit} className="flex gap-2 rounded-2xl border border-stone-200 bg-white p-2">
              <input
                name="message"
                autoFocus
                placeholder="Écrivez votre message..."
                className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
              />
              <button
                className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-950 text-white transition hover:bg-emerald-800"
                aria-label="Envoyer"
              >
                <Send size={17} />
              </button>
            </form>
          </div>
        </div>
      </ModalShell>
    );
  }

  if (loading) {
    return (
      <ModalShell onClose={onClose} label="Messagerie Économia" wide>
        <div className="grid h-[min(400px,60dvh)] place-items-center text-sm text-stone-500">Chargement des messages…</div>
      </ModalShell>
    );
  }

  if (!currentUserId) {
    return (
      <ModalShell onClose={onClose} label="Messagerie Économia" wide>
        <div className="grid h-[min(400px,60dvh)] place-items-center px-6 text-center text-sm text-stone-500">
          Connectez-vous pour accéder à vos messages.
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell onClose={onClose} label="Messagerie Économia" wide>
      <div className="grid h-[calc(100dvh-env(safe-area-inset-top))] min-h-0 sm:h-[min(720px,calc(100dvh-2rem))] md:grid-cols-[250px_1fr] lg:grid-cols-[280px_1fr]">
        <aside className="hidden border-r border-stone-200 p-6 pt-9 md:block">
          <h2 className="font-display text-2xl font-semibold text-emerald-950">Messages</h2>
          <div className="mt-7 space-y-2">
            {conversations.length === 0 && (
              <p className="text-sm text-stone-500">Aucune conversation pour l'instant. Contactez un vendeur depuis une offre.</p>
            )}
            {conversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => setActiveId(conv.id)}
                className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                  activeId === conv.id ? "bg-emerald-100" : "hover:bg-stone-100"
                }`}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-300">
                  {conv.peerName.slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-stone-800">{conv.peerName}</span>
                  <span className="block truncate text-xs text-stone-500">
                    {conv.lastMessage || (conv.listingTitle ? `À propos de ${conv.listingTitle}` : "Nouvelle discussion")}
                  </span>
                </span>
                {conv.unreadCount > 0 && (
                  <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-emerald-900 px-1.5 text-[10px] font-bold text-white">
                    {conv.unreadCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>
        <div className="flex min-h-0 flex-col p-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-8 sm:p-6 lg:p-8">
          {!activeConversation ? (
            <div className="grid flex-1 place-items-center text-center text-sm text-stone-500">
              Sélectionnez une conversation pour l'afficher.
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-stone-200 pb-5 pr-12">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-emerald-950 text-xs font-bold text-lime-300">
                  {activeConversation.peerName.slice(0, 2).toUpperCase()}
                </span>
                <div>
                  <h3 className="font-bold text-stone-900">{activeConversation.peerName}</h3>
                  {activeConversation.listingTitle && (
                    <p className="text-xs text-stone-500">À propos de {activeConversation.listingTitle}</p>
                  )}
                </div>
              </div>
              <div className="no-scrollbar flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-y-auto py-5 sm:py-6">
                {thread.length === 0 && (
                  <div className="max-w-[82%] self-start rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-sm leading-6 text-stone-700 shadow-sm">
                    Démarrez la conversation avec {activeConversation.peerName}.
                  </div>
                )}
                {thread.map((message) => {
                  const mine = message.senderId === currentUserId;
                  return (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                        mine ? "self-end rounded-br-sm bg-emerald-900 text-white" : "self-start rounded-bl-sm bg-white text-stone-700 shadow-sm"
                      }`}
                    >
                      {message.body}
                      <span className={`mt-1 block text-[10px] ${mine ? "text-emerald-200" : "text-stone-400"}`}>
                        {new Date(message.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
              <form onSubmit={submit} className="flex gap-2 rounded-2xl border border-stone-200 bg-white p-2">
                <input
                  name="message"
                  autoFocus
                  placeholder="Écrivez votre message..."
                  className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
                />
                <button
                  disabled={sending}
                  className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-950 text-white transition hover:bg-emerald-800 disabled:opacity-50"
                  aria-label="Envoyer"
                >
                  <Send size={17} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

export default function App() {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"Tous" | Category>("Tous");
  const [location, setLocation] = useState("Toutes les villes");
  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("economia-favorites") || "[]");
    } catch {
      return [];
    }
  });
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [priceMax, setPriceMax] = useState<number | null>(null);
  const [aiSearching, setAiSearching] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [messageContext, setMessageContext] = useState<{ listingId?: string; sellerName?: string } | undefined>();
  const [paymentOrderId, setPaymentOrderId] = useState<string | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [userName, setUserName] = useState("");
  const [userVerified, setUserVerified] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<"pending" | "approved" | "rejected" | undefined>();
  const [verificationRequests, setVerificationRequests] = useState<VerificationRequest[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [adminAccessOpen, setAdminAccessOpen] = useState(false);
  const [adminView, setAdminView] = useState(false);
  const [reports, setReports] = useState<Report[]>(initialReports);
  const [adminStories, setAdminStories] = useState<Story[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>(initialAdminUsers);
  const [aiOpen, setAiOpen] = useState(false);
  const [educationalVideos, setEducationalVideos] = useState<EducationalVideo[]>(initialEducationalVideos);
  const [selectedVideo, setSelectedVideo] = useState<EducationalVideo | null>(null);
  const [videoPublishOpen, setVideoPublishOpen] = useState(false);
  const [videoCategory, setVideoCategory] = useState<(typeof videoCategories)[number]>("Toutes");
  const [platformStats, setPlatformStats] = useState<PlatformStats>({ totalUsers: 0, totalListings: 0, categoryCounts: {} });
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [businessDirectoryOpen, setBusinessDirectoryOpen] = useState(false);
  const [businessSpaceOpen, setBusinessSpaceOpen] = useState(false);
  const deepLinkHandled = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("admin") === "1") setAdminAccessOpen(true);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void getCurrentMember()
      .then((member) => {
        if (!member) return;
        setCurrentUserId(member.id);
        if (member.role === "admin") return;
        setUserName(member.displayName);
        setUserVerified(member.isVerified);
        setVerificationStatus(member.verificationStatus);
      })
      .catch((error) => console.warn("Session membre indisponible.", error));
  }, []);

  // Compteur de notifications non lues (messages, commandes...), tenu à jour en direct :
  // rechargé au montage puis incrémenté dès qu'une nouvelle notification arrive en base.
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !currentUserId) return;
    void fetchUnreadNotificationCount().then(setUnreadNotifications);

    const channel = supabase
      .channel(`notifications:${currentUserId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${currentUserId}` },
        () => setUnreadNotifications((count) => count + 1),
      )
      .subscribe();

    return () => { void supabase?.removeChannel(channel); };
  }, [currentUserId]);

  useEffect(() => {
    localStorage.setItem("economia-favorites", JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void fetchPublicListings()
      .then((databaseListings) => {
        if (!databaseListings.length) return;
        const allowedCategories: Category[] = ["Agriculture", "Artisanat", "Mode", "Maison", "Services"];
        setProducts(databaseListings.map((listing, index) => ({
          id: 10000 + index,
          databaseId: listing.id,
          title: listing.title,
          category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
          price: listing.price,
          unit: listing.priceUnit,
          location: listing.city,
          seller: listing.seller,
          sellerId: listing.sellerId,
          rating: listing.rating,
          reviews: listing.reviews,
          image: listing.image || initialProducts[index % initialProducts.length].image,
          verified: listing.verified,
          trustScore: listing.trustScore,
          badges: listing.badges,
          description: listing.description,
          availability: listing.availability,
          status: "Publié",
        })));
      })
      .catch((error) => console.warn("Supabase indisponible, utilisation des données locales.", error));
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void fetchEducationalVideos()
      .then((databaseVideos) => {
        if (!databaseVideos.length) return;
        setEducationalVideos(databaseVideos.map((video, index) => ({
          id: 30000 + index,
          databaseId: video.id,
          title: video.title,
          description: video.description,
          category: video.category as EducationalVideo["category"],
          level: video.level as EducationalVideo["level"],
          creator: video.creator,
          videoUrl: video.videoUrl,
          thumbnailUrl: video.thumbnailUrl,
          duration: video.duration,
          views: video.views,
          publishedAt: video.publishedAt,
          status: "Publié",
        })));
      })
      .catch((error) => console.warn("Vidéos Supabase indisponibles, utilisation des vidéos de démonstration.", error));
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void fetchPlatformStats().then(setPlatformStats).catch((error) => console.warn("Statistiques indisponibles.", error));
    void fetchFeaturedTestimonials().then(setTestimonials).catch((error) => console.warn("Témoignages indisponibles.", error));
  }, []);

  useEffect(() => {
    if (deepLinkHandled.current) return;
    deepLinkHandled.current = true;
    const params = new URLSearchParams(window.location.search);
    const offerKey = params.get("offre");
    const videoKey = params.get("video");

    if (offerKey) {
      const localProduct = initialProducts.find((product) => String(product.id) === offerKey);
      if (localProduct) setSelectedProduct(localProduct);
      else if (isSupabaseConfigured) {
        void fetchPublicListingById(offerKey).then((listing) => {
          if (!listing) { showToast("Cette offre n'est pas disponible ou attend encore sa validation.", "neutral"); return; }
          const allowedCategories: Category[] = ["Agriculture", "Artisanat", "Mode", "Maison", "Services"];
          const product: Product = {
            id: Date.now(), databaseId: listing.id, title: listing.title,
            category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
            price: listing.price, unit: listing.priceUnit, location: listing.city, seller: listing.seller,
            rating: listing.rating, reviews: listing.reviews, image: listing.image || initialProducts[0].image,
            verified: listing.verified, description: listing.description, availability: listing.availability, status: "Publié",
          };
          setProducts((current) => current.some((item) => item.databaseId === listing.id) ? current : [product, ...current]);
          setSelectedProduct(product);
        }).catch(() => showToast("Cette offre n'est pas disponible ou attend encore sa validation.", "neutral"));
      }
    } else if (videoKey) {
      const localVideo = initialEducationalVideos.find((video) => String(video.id) === videoKey);
      if (localVideo) setSelectedVideo(localVideo);
      else if (isSupabaseConfigured) {
        void fetchEducationalVideoById(videoKey).then((video) => {
          if (!video) { showToast("Cette vidéo n'est pas disponible ou attend encore sa validation.", "neutral"); return; }
          const educationalVideo: EducationalVideo = {
            id: Date.now(), databaseId: video.id, title: video.title, description: video.description,
            category: video.category as EducationalVideo["category"], level: video.level as EducationalVideo["level"],
            creator: video.creator, videoUrl: video.videoUrl, thumbnailUrl: video.thumbnailUrl,
            duration: video.duration, views: video.views, publishedAt: video.publishedAt, status: "Publié",
          };
          setEducationalVideos((current) => current.some((item) => item.databaseId === video.id) ? current : [educationalVideo, ...current]);
          setSelectedVideo(educationalVideo);
        }).catch(() => showToast("Cette vidéo n'est pas disponible ou attend encore sa validation.", "neutral"));
      }
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesQuery =
        !normalizedQuery ||
        [product.title, product.category, product.seller, product.location]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);
      const matchesCategory = category === "Tous" || product.category === category;
      const matchesLocation = location === "Toutes les villes" || product.location === location;
      const matchesFavorite = !favoritesOnly || favorites.includes(product.id);
      const matchesBudget = priceMax === null || product.price <= priceMax;
      const isVisible = product.status !== "Masqué";
      return matchesQuery && matchesCategory && matchesLocation && matchesFavorite && matchesBudget && isVisible;
    });
  }, [products, query, category, location, favoritesOnly, favorites, priceMax]);

  const scrollToMarketplace = () => {
    window.setTimeout(
      () => document.getElementById("marketplace")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      30,
    );
  };

  // Recherche acheteur en langage naturel (document partie 9) : l'IA ne fait qu'extraire
  // des critères, qui remplissent ensuite les filtres existants (query/category/location/
  // priceMax) — les résultats affichés restent toujours les vrais produits déjà chargés.
  const runAiSearch = async () => {
    const raw = query.trim();
    if (!raw) { setFavoritesOnly(false); scrollToMarketplace(); return; }
    setAiSearching(true);
    try {
      const criteria = await extractSearchCriteria(raw);
      if (criteria.category) setCategory(criteria.category as Category);
      if (criteria.location) setLocation(criteria.location);
      setPriceMax(criteria.maxPrice ?? null);
      setQuery(criteria.keywords.length ? criteria.keywords.join(" ") : "");
    } catch {
      // L'IA n'a pas pu extraire de critères : on garde la recherche simple par mots-clés
      // telle quelle plutôt que de bloquer l'utilisateur.
    } finally {
      setAiSearching(false);
      setFavoritesOnly(false);
      scrollToMarketplace();
    }
  };

  const showToast = (message: string, tone: "success" | "neutral" = "success") =>
    setToast({ message, tone });

  const sharePublication = async (kind: "offre" | "video", key: string, title: string, pending = false) => {
    const isBundledDemo = kind === "offre"
      ? initialProducts.some((product) => String(product.id) === key)
      : initialEducationalVideos.some((video) => String(video.id) === key);
    if (!isBundledDemo && /^\d+$/.test(key)) {
      showToast("Cette publication est locale. Configurez Supabase pour créer un lien visible sur un autre appareil.", "neutral");
      return;
    }
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set(kind, key);
    try {
      if (navigator.share) await navigator.share({ title: `${title} · Économia`, text: `Découvrez ${title} sur Économia.`, url: url.toString() });
      else {
        await navigator.clipboard.writeText(url.toString());
        showToast("Lien copié. Vous pouvez maintenant le partager.");
      }
      if (pending) showToast("Lien copié. La publication peut être masquée par l'administration si elle est hors sujet.", "neutral");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      showToast("Impossible de partager automatiquement ce lien.", "neutral");
    }
  };

  const clearSharedRoute = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("offre");
    url.searchParams.delete("video");
    window.history.replaceState({}, "", url.pathname + (url.search ? url.search : "") + url.hash);
  };

  const clearAdminRoute = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("admin");
    window.history.replaceState({}, "", url.pathname + (url.search ? url.search : "") + url.hash);
  };

  const toggleFavorite = (id: number) => {
    setFavorites((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const openMessages = (context?: { listingId?: string; sellerName?: string }) => {
    setMessageContext(context);
    setMessagesOpen(true);
    setSelectedProduct(null);
  };

  const handlePublishClick = () => {
    if (!userName) {
      setAuthOpen(true);
      showToast("Créez d'abord votre profil pour publier.", "neutral");
      return;
    }
    setPublishOpen(true);
  };

  const handleVideoPublishClick = () => {
    if (!userName) {
      setAuthOpen(true);
      showToast("Créez votre profil avant de publier une vidéo.", "neutral");
      return;
    }
    setVideoPublishOpen(true);
  };

  const filteredEducationalVideos = educationalVideos.filter((video) =>
    video.status !== "Masqué" && (videoCategory === "Toutes" || video.category === videoCategory),
  );

  const handleProfileClick = () => {
    if (userName) setProfileOpen(true);
    else setAuthOpen(true);
  };

  const headerNavClass = userName
    ? "text-sm font-semibold text-emerald-950/65 transition hover:text-emerald-950"
    : "text-sm font-semibold text-white/80 transition hover:text-white";
  const headerIconClass = userName
    ? "relative grid h-10 w-10 place-items-center rounded-full text-emerald-950/65 transition hover:bg-emerald-100 hover:text-emerald-950"
    : "relative grid h-10 w-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white";

  if (adminView) {
    return (
      <AdminDashboard
        products={products}
        videos={educationalVideos}
        verificationRequests={verificationRequests}
        users={adminUsers}
        reports={reports}
        stories={adminStories}
        onBack={() => { setAdminView(false); clearAdminRoute(); }}
        onProductStatus={async (id, status) => {
          const product = products.find((item) => item.id === id);
          if (product?.databaseId && isSupabaseConfigured && status) {
            try {
              await adminUpdateListingStatus(product.databaseId, status === "Publié" ? "published" : status === "Masqué" ? "hidden" : "rejected");
            } catch (error) {
              showToast(error instanceof Error ? error.message : "La base n'a pas pu être mise à jour.", "neutral");
              return;
            }
          }
          setProducts((current) => current.map((item) => item.id === id ? { ...item, status } : item));
          showToast(status === "Masqué" ? "L'offre a été masquée." : "L'offre est à nouveau visible et partageable.");
        }}
        onDeleteProduct={async (id) => {
          const product = products.find((item) => item.id === id);
          if (product?.databaseId && isSupabaseConfigured) {
            try { await adminDeleteListing(product.databaseId); }
            catch (error) { showToast(error instanceof Error ? error.message : "Suppression impossible.", "neutral"); return; }
          }
          setProducts((current) => current.filter((product) => product.id !== id));
          showToast("L'offre a été supprimée.");
        }}
        onVideoStatus={async (id, status) => {
          const video = educationalVideos.find((item) => item.id === id);
          if (video?.databaseId && isSupabaseConfigured) {
            try { await adminUpdateVideoStatus(video.databaseId, status === "Publié" ? "published" : status === "Masqué" ? "hidden" : "rejected"); }
            catch (error) { showToast(error instanceof Error ? error.message : "La vidéo n'a pas pu être modérée.", "neutral"); return; }
          }
          setEducationalVideos((current) => current.map((item) => item.id === id ? { ...item, status } : item));
          showToast(status === "Publié" ? "La vidéo éducative est maintenant publique." : "Le statut de la vidéo a été mis à jour.");
        }}
        onStoryStatus={async (id, status) => {
          try {
            await adminUpdateStoryStatus(id, status);
          } catch (error) {
            showToast(error instanceof Error ? error.message : "La story n'a pas pu être modérée.", "neutral");
            return;
          }
          setAdminStories((current) => current.map((story) => story.id === id ? { ...story, status } : story));
          showToast(status === "published" ? "La story est maintenant visible." : "Le statut de la story a été mis à jour.");
        }}
        onDeleteVideo={async (id) => {
          const video = educationalVideos.find((item) => item.id === id);
          if (video?.databaseId && isSupabaseConfigured) {
            try { await adminDeleteVideo(video.databaseId); }
            catch (error) { showToast(error instanceof Error ? error.message : "Suppression impossible.", "neutral"); return; }
          }
          setEducationalVideos((current) => current.filter((video) => video.id !== id));
          showToast("La vidéo a été retirée.");
        }}
        onReviewVerification={async (id, decision) => {
          if (isSupabaseConfigured) await reviewVerificationRequest(id, decision);
          setVerificationRequests((current) => current.map((request) => request.id === id ? { ...request, status: decision } : request));
          showToast(decision === "approved" ? "Le profil est maintenant certifié." : "La demande a été refusée.");
        }}
        onCreateCertifiedUser={async (input) => {
          if (!isSupabaseConfigured) throw new Error("Supabase doit être configuré pour créer un compte certifié.");
          const created = await createCertifiedUser(input);
          setAdminUsers((current) => [{ id: Date.now(), name: created.displayName, role: input.role, location: "À compléter", verified: true, status: "Actif", listings: 0 }, ...current]);
          showToast("Le compte certifié a été créé.");
        }}
        onToggleUserVerification={(id) => setAdminUsers((current) => current.map((user) => user.id === id ? { ...user, verified: !user.verified } : user))}
        onToggleUserStatus={(id) => setAdminUsers((current) => current.map((user) => user.id === id ? { ...user, status: user.status === "Actif" ? "Suspendu" : "Actif" } : user))}
        onResolveReport={(id) => setReports((current) => current.map((report) => report.id === id ? { ...report, status: "Résolu" } : report))}
      />
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f5ed] text-stone-900">
      <header className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl ${userName ? "border-stone-200 bg-[#faf9f4]/95 text-emerald-950 shadow-sm" : "border-white/10 bg-emerald-950/90 text-white"}`}>
        <div className="mx-auto flex h-[68px] max-w-[1600px] items-center justify-between px-4 sm:h-[72px] sm:px-6 lg:px-8 xl:px-12">
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
            <Logo light={!userName} />
          </button>

          <nav className="hidden items-center gap-6 xl:flex 2xl:gap-8" aria-label="Navigation principale">
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className={headerNavClass}
            >
              Accueil
            </button>
            <button
              onClick={() => {
                setFavoritesOnly(false);
                scrollToMarketplace();
              }}
              className={headerNavClass}
            >
              Marketplace
            </button>
            <button
              onClick={() => document.getElementById("vision")?.scrollIntoView({ behavior: "smooth" })}
              className={headerNavClass}
            >
              Notre vision
            </button>
            <button
              onClick={() => document.getElementById("media")?.scrollIntoView({ behavior: "smooth" })}
              className={headerNavClass}
            >
              Media
            </button>
            <button
              onClick={() => setBusinessDirectoryOpen(true)}
              className={headerNavClass}
            >
              Entreprises
            </button>
          </nav>

          <div className="hidden items-center gap-1.5 xl:flex 2xl:gap-2">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className={headerIconClass}
              aria-label="Notifications"
            >
              <Bell size={19} />
              {unreadNotifications > 0 && (
                <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                  {unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setFavoritesOnly(true);
                scrollToMarketplace();
              }}
              className={headerIconClass}
              aria-label="Mes favoris"
            >
              <Heart size={19} />
              {favorites.length > 0 && (
                <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-lime-300 px-1 text-[9px] font-black text-emerald-950">
                  {favorites.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => openMessages()}
              className={headerIconClass}
              aria-label="Messages"
            >
              <MessageCircle size={19} />
            </button>
            <button
              type="button"
              onClick={handleProfileClick}
              className={`ml-2 flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold transition ${userName ? "border-emerald-200 bg-emerald-50 text-emerald-950 hover:bg-emerald-100" : "border-white/25 text-white hover:bg-white hover:text-emerald-950"}`}
            >
              {userName && <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-950 text-[9px] text-lime-300">{userName.slice(0, 2).toUpperCase()}</span>}
              {userName ? userName.split(" ")[0] : "Se connecter"}
            </button>
            <button
              type="button"
              onClick={handlePublishClick}
              className="ml-1 flex items-center gap-2 rounded-full bg-lime-300 px-5 py-2.5 text-sm font-bold text-emerald-950 transition hover:bg-lime-200"
            >
              <Plus size={17} /> Publier
            </button>
          </div>

          <div className="flex items-center gap-1 xl:hidden">
            <button
              type="button"
              onClick={() => setMobileMenu((current) => !current)}
              className={`grid h-11 w-11 place-items-center rounded-full ${userName ? "text-emerald-950" : "text-white"}`}
              aria-label="Ouvrir le menu"
            >
              {mobileMenu ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenu && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className={`max-h-[calc(100svh-68px)] overflow-y-auto border-t xl:hidden ${userName ? "border-stone-200 bg-[#faf9f4] text-emerald-950" : "border-white/10 bg-emerald-950"}`}
            >
              <div className="mx-auto max-w-xl space-y-1 px-4 py-4 sm:px-6 sm:py-5">
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    setFavoritesOnly(false);
                    scrollToMarketplace();
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  Explorer les offres
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    setFavoritesOnly(true);
                    scrollToMarketplace();
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  Mes favoris ({favorites.length})
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    handleProfileClick();
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  {userName ? "Mon profil" : "Créer un compte"}
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    setNotificationsOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  Notifications
                  {unreadNotifications > 0 && <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px]">{unreadNotifications}</span>}
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    document.getElementById("media")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  Vidéos éducatives
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    setBusinessDirectoryOpen(true);
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  Entreprises
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {!userName ? (
        <section className="hero-section relative flex items-end overflow-hidden pt-20 sm:pt-24">
          <motion.img
            initial={{ scale: 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.6, ease: [0.2, 0.75, 0.2, 1] }}
            src={heroImage}
            alt="Marché local africain animé"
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
                L'économie locale, enfin visible
              </p>
              <h1 className="font-display text-[clamp(3.35rem,14vw,8.5rem)] font-semibold leading-[0.82] tracking-[-0.065em] text-white sm:leading-[0.78]">
                Économia
              </h1>
              <p className="mt-5 max-w-2xl text-balance font-display text-[clamp(1.65rem,5vw,3.3rem)] font-medium leading-[1.06] tracking-[-0.035em] text-white sm:mt-7">
                Trouvez. Échangez. Faites grandir vos idées.
              </p>
              <p className="mt-4 max-w-xl text-sm leading-6 text-white/75 min-[380px]:text-base min-[380px]:leading-7 sm:mt-5 sm:text-lg">
                Produits, services et talents locaux réunis dans un espace simple, fiable et pensé pour l'Afrique.
              </p>
            </motion.div>

            <motion.form
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.45 }}
              onSubmit={(event) => {
                event.preventDefault();
                void runAiSearch();
              }}
              className="mt-7 flex max-w-3xl flex-col gap-1.5 rounded-[1.2rem] bg-white p-2 shadow-2xl shadow-emerald-950/30 sm:mt-9 md:flex-row md:rounded-full"
            >
              <label className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5">
                <Search size={21} className="shrink-0 text-emerald-800" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Que recherchez-vous ?"
                  className="w-full bg-transparent text-sm text-stone-800 outline-none placeholder:text-stone-400 sm:text-base"
                  aria-label="Rechercher un produit ou un service"
                />
              </label>
              <div className="hidden h-7 w-px self-center bg-stone-200 md:block" />
              <label className="flex items-center gap-2 border-t border-stone-100 px-4 py-2 md:w-44 md:border-t-0">
                <MapPin size={18} className="shrink-0 text-emerald-800" />
                <select
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  className="w-full appearance-none bg-transparent text-sm font-semibold text-stone-600 outline-none"
                  aria-label="Choisir une ville"
                >
                  <option>Toutes les villes</option>
                  <option>Douala</option>
                  <option>Yaoundé</option>
                  <option>Bafoussam</option>
                  <option>Kribi</option>
                  <option>Buea</option>
                  <option>À distance</option>
                </select>
                <ChevronDown size={15} className="text-stone-400" />
              </label>
              <button
                disabled={aiSearching}
                className="min-h-12 rounded-xl bg-emerald-950 px-7 py-3.5 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60 md:rounded-full"
              >
                {aiSearching ? "Analyse..." : "Rechercher"}
              </button>
            </motion.form>
          </div>
        </section>
        ) : (
        <section className="relative overflow-hidden bg-[#eaf0e8] pb-12 pt-28 sm:pb-16 sm:pt-32">
          <div className="absolute -right-32 -top-36 h-96 w-96 rounded-full bg-lime-300/30 blur-3xl" />
          <div className="relative mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="grid gap-9 lg:grid-cols-[1fr_0.9fr] lg:items-end">
              <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-emerald-700">
                  <span>Votre espace Économia</span>
                  {userVerified && <span className="flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-[9px] text-white"><ShieldCheck size={12} /> Certifié</span>}
                </div>
                <h1 className="mt-4 text-balance font-display text-5xl font-semibold leading-[0.95] tracking-[-0.045em] text-emerald-950 sm:text-6xl lg:text-7xl">
                  Bonjour, {userName.split(" ")[0]}.
                </h1>
                <p className="mt-5 max-w-2xl text-base leading-7 text-stone-600 sm:text-lg">Trouvez une opportunité, partagez votre savoir-faire et suivez le développement de votre activité.</p>
                <form
                  onSubmit={(event) => { event.preventDefault(); void runAiSearch(); }}
                  className="mt-7 flex max-w-2xl gap-2 rounded-2xl bg-white p-2 shadow-sm"
                >
                  <label className="flex min-w-0 flex-1 items-center gap-3 px-3"><Search size={19} className="text-emerald-700" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher une offre locale..." className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none" /></label>
                  <button disabled={aiSearching} className="rounded-xl bg-emerald-950 px-5 text-sm font-black text-white disabled:opacity-60"><span className="hidden min-[420px]:inline">{aiSearching ? "Analyse..." : "Rechercher"}</span><Search className="min-[420px]:hidden" size={18} /></button>
                </form>
              </motion.div>

              <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                {[
                  { label: "Publier une offre", description: "Produit ou service", icon: Plus, action: handlePublishClick },
                  { label: "Créer une story", description: "Visible 24 heures", icon: Play, action: () => document.getElementById("stories")?.scrollIntoView({ behavior: "smooth", block: "start" }) },
                  { label: "Partager un cours", description: "Vidéo éducative", icon: Film, action: handleVideoPublishClick },
                  { label: "Mes messages", description: "Échanger directement", icon: MessageCircle, action: () => openMessages() },
                  { label: "Ma page", description: "Personnaliser ma vitrine", icon: Briefcase, action: () => setBusinessSpaceOpen(true) },
                ].map((action) => {
                  const Icon = action.icon;
                  return <button key={action.label} onClick={action.action} className="group min-h-32 rounded-2xl border border-emerald-900/10 bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-emerald-800 transition group-hover:bg-lime-300"><Icon size={18} /></span><span className="mt-5 block text-sm font-black text-emerald-950">{action.label}</span><span className="mt-1 block text-[11px] text-stone-500">{action.description}</span></button>;
                })}
              </motion.div>
            </div>
          </div>
        </section>
        )}

        <section id="stories" className="scroll-mt-20 border-b border-stone-200 bg-white py-7">
          <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">En direct des acteurs locaux</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-emerald-950">Stories du jour</h2>
              </div>
              <p className="hidden text-xs text-stone-400 sm:block">Photos visibles pendant 24 heures</p>
            </div>
            <StoriesBar
              onOpenListing={(listingId) => {
                const alreadyLoaded = products.find((item) => item.databaseId === listingId);
                if (alreadyLoaded) { setSelectedProduct(alreadyLoaded); return; }
                void fetchPublicListingById(listingId).then((listing) => {
                  if (!listing) return;
                  const allowedCategories: Category[] = ["Agriculture", "Artisanat", "Mode", "Maison", "Services"];
                  setSelectedProduct({
                    id: Date.now(), databaseId: listing.id, title: listing.title,
                    category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
                    price: listing.price, unit: listing.priceUnit, location: listing.city, seller: listing.seller,
                    sellerId: listing.sellerId, rating: listing.rating, reviews: listing.reviews,
                    image: listing.image || initialProducts[0].image, verified: listing.verified,
                    description: listing.description, availability: listing.availability, status: "Publié",
                  });
                });
              }}
              onOpenBusiness={(ownerId) => setViewingProfileId(ownerId)}
            />
          </div>
        </section>

        <section id="media" className="scroll-mt-20 bg-[#edf3ec] py-16 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-emerald-700"><Film size={16} /> Économia Media</p>
                <h2 className="mt-4 text-balance font-display text-4xl font-semibold leading-tight tracking-[-0.04em] text-emerald-950 sm:text-5xl lg:text-6xl">Apprenez auprès de celles et ceux qui font.</h2>
                <p className="mt-5 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">Des vidéos courtes pour développer une activité, mieux vendre, gérer son argent et découvrir des méthodes utiles.</p>
              </div>
              <button onClick={handleVideoPublishClick} className="flex min-h-12 w-fit items-center gap-2 rounded-full bg-emerald-950 px-6 py-3.5 text-sm font-black text-white transition hover:bg-emerald-800"><UploadCloud size={18} /> Publier une vidéo</button>
            </div>

            <div className="no-scrollbar mt-9 flex gap-2 overflow-x-auto pb-2">
              {videoCategories.map((category) => (
                <button key={category} onClick={() => setVideoCategory(category)} className={`shrink-0 rounded-full border px-4 py-2.5 text-xs font-black transition ${videoCategory === category ? "border-emerald-950 bg-emerald-950 text-white" : "border-emerald-200 bg-white/50 text-emerald-800 hover:border-emerald-600"}`}>{category}</button>
              ))}
            </div>

            {filteredEducationalVideos.length ? (
              <div className="mt-8 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {filteredEducationalVideos.map((video) => <EducationalVideoCard key={video.id} video={video} onOpen={() => setSelectedVideo(video)} />)}
              </div>
            ) : (
              <div className="mt-8 border-y border-emerald-200 py-16 text-center"><Film size={30} className="mx-auto text-emerald-300" /><p className="mt-3 text-sm font-bold text-emerald-950">Aucune vidéo dans cette catégorie.</p></div>
            )}
          </div>
        </section>

        <section id="marketplace" className="scroll-mt-20 py-20 sm:py-28">
          <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-700">
                  Marketplace locale
                </p>
                <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold leading-tight tracking-[-0.04em] text-emerald-950 sm:text-5xl">
                  {favoritesOnly ? "Vos offres enregistrées" : "Des offres proches de vos besoins"}
                </h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-stone-600">
                Explorez des produits et services présentés directement par celles et ceux qui les créent.
              </p>
            </div>

            <div className="mt-8">
              <StoriesBar
                onOpenListing={(listingId) => {
                  const alreadyLoaded = products.find((item) => item.databaseId === listingId);
                  if (alreadyLoaded) { setSelectedProduct(alreadyLoaded); return; }
                  void fetchPublicListingById(listingId).then((listing) => {
                    if (!listing) return;
                    const allowedCategories: Category[] = ["Agriculture", "Artisanat", "Mode", "Maison", "Services"];
                    setSelectedProduct({
                      id: Date.now(), databaseId: listing.id, title: listing.title,
                      category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
                      price: listing.price, unit: listing.priceUnit, location: listing.city, seller: listing.seller,
                      sellerId: listing.sellerId, rating: listing.rating, reviews: listing.reviews,
                      image: listing.image || initialProducts[0].image, verified: listing.verified,
                      description: listing.description, availability: listing.availability, status: "Publié",
                    });
                  });
                }}
                onOpenBusiness={(ownerId) => setViewingProfileId(ownerId)}
              />
            </div>

            <div className="no-scrollbar mt-10 flex gap-2 overflow-x-auto pb-2">
              {categories.map((item) => {
                const Icon = item.name !== "Tous" ? categoryIcons[item.name] : null;
                const realCount = platformStats.categoryCounts[item.name];
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      setCategory(item.name);
                      setFavoritesOnly(false);
                    }}
                    className={`group flex shrink-0 items-center gap-2 rounded-full border px-5 py-3 text-sm font-bold transition ${
                      category === item.name && !favoritesOnly
                        ? "border-emerald-950 bg-emerald-950 text-white"
                        : "border-stone-300 bg-transparent text-stone-600 hover:border-emerald-700 hover:text-emerald-800"
                    }`}
                    title={item.description}
                  >
                    {Icon && <Icon size={15} className="transition group-hover:-rotate-6" />}
                    {item.name}
                    {typeof realCount === "number" && realCount > 0 && (
                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${category === item.name && !favoritesOnly ? "bg-white/20" : "bg-stone-100 text-stone-500"}`}>{realCount}</span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setFavoritesOnly((current) => !current)}
                className={`ml-auto flex shrink-0 items-center gap-2 rounded-full border px-5 py-3 text-sm font-bold transition ${
                  favoritesOnly
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-stone-300 text-stone-600 hover:border-rose-200 hover:text-rose-600"
                }`}
              >
                <Heart size={16} fill={favoritesOnly ? "currentColor" : "none"} /> Favoris
              </button>
            </div>

            {(query || location !== "Toutes les villes") && (
              <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-stone-500">
                <SlidersHorizontal size={16} />
                <span>{filteredProducts.length} résultat(s)</span>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setLocation("Toutes les villes");
                  }}
                  className="font-bold text-emerald-800 hover:underline"
                >
                  Effacer les filtres
                </button>
              </div>
            )}

            {filteredProducts.length > 0 ? (
              <div className="mt-8 grid gap-x-4 gap-y-10 sm:mt-10 sm:grid-cols-2 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-3 2xl:grid-cols-4">
                {filteredProducts.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={index}
                    favorite={favorites.includes(product.id)}
                    onFavorite={() => toggleFavorite(product.id)}
                    onOpen={() => setSelectedProduct(product)}
                  />
                ))}
              </div>
            ) : (
              <div className="mt-12 border-y border-stone-200 py-20 text-center">
                <Search size={30} className="mx-auto text-stone-300" />
                <h3 className="mt-4 font-display text-2xl font-semibold text-emerald-950">Aucune offre trouvée</h3>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-stone-500">
                  Essayez une autre catégorie ou une recherche plus simple.
                </p>
                <button
                  onClick={() => {
                    setQuery("");
                    setLocation("Toutes les villes");
                    setCategory("Tous");
                    setFavoritesOnly(false);
                  }}
                  className="mt-5 text-sm font-bold text-emerald-800 hover:underline"
                >
                  Voir toutes les offres
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="bg-emerald-950 py-20 text-white sm:py-28">
          <div className="mx-auto grid max-w-[1600px] gap-9 px-4 sm:px-6 md:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-12 xl:px-12">
            <div className="relative overflow-hidden rounded-[1.75rem]">
              <img
                src="https://images.pexels.com/photos/31283908/pexels-photo-31283908.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1000&w=1200"
                alt="Producteur de cacao au travail"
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
              <span className="text-xs font-black uppercase tracking-[0.22em] text-lime-300">Pour les acteurs locaux</span>
              <h2 className="mt-5 max-w-xl font-display text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-6xl">
                Votre travail mérite d'être trouvé.
              </h2>
              <p className="mt-6 max-w-xl text-base leading-7 text-white/70 sm:text-lg">
                Créez une présence professionnelle, publiez une offre en quelques minutes et échangez directement avec de nouveaux clients.
              </p>
              <div className="mt-8 space-y-4">
                {[
                  "Une publication simple, même sur mobile",
                  "Un contact direct avec les clients",
                  "Des profils conçus pour renforcer la confiance",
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
                onClick={handlePublishClick}
                className="mt-10 inline-flex items-center gap-2 rounded-full bg-lime-300 px-6 py-3.5 text-sm font-black text-emerald-950 transition hover:bg-lime-200"
              >
                Publier ma première offre <ArrowRight size={17} />
              </button>
            </motion.div>
          </div>
        </section>

        <section id="vision" className="scroll-mt-20 py-20 sm:py-28">
          <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
            <div className="grid gap-10 border-b border-stone-300 pb-16 lg:grid-cols-[1fr_1.1fr] lg:items-end">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.22em] text-emerald-700">La vision Économia</p>
                <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-[-0.04em] text-emerald-950 sm:text-6xl">
                  Commencer simple. Construire grand.
                </h2>
              </div>
              <p className="max-w-2xl text-base leading-7 text-stone-600 sm:text-lg">
                La marketplace est le premier pont. Demain, Économia réunira contenu, formation, communauté et outils professionnels dans un même écosystème africain.
              </p>
            </div>

            <div className="grid divide-y divide-stone-300 sm:grid-cols-2 sm:divide-x sm:[&>*:nth-child(odd)]:border-l-0 lg:grid-cols-5 lg:divide-y-0 lg:[&>*]:border-l lg:[&>*:first-child]:border-l-0">
              {[
                ["01", "Marketplace", "Vendre et trouver localement"],
                ["02", "Media", "S'inspirer par des histoires utiles"],
                ["03", "Academy", "Développer des compétences"],
                ["04", "Community", "Créer des collaborations"],
                ["05", "Services", "Piloter son activité"],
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

        <ActorsShowcase />

        <TestimonialsSection testimonials={testimonials} />

        <JoinSplitCTA
          totalUsers={platformStats.totalUsers}
          onBuyerClick={() => setAuthOpen(true)}
          onSellerClick={() => setAuthOpen(true)}
        />
      </main>

      <footer className="bg-[#062f23] pb-28 pt-16 text-white sm:pb-10">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
          <div className="grid gap-10 border-b border-white/10 pb-12 lg:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <Logo light />
              <p className="mt-5 max-w-md text-sm leading-6 text-white/55">
                L'écosystème numérique qui inspire, connecte et développe les acteurs économiques africains.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-[0.18em] text-lime-300">Explorer</h3>
              <div className="mt-5 space-y-3 text-sm text-white/65">
                <button onClick={scrollToMarketplace} className="block hover:text-white">Marketplace</button>
                <button onClick={handlePublishClick} className="block hover:text-white">Publier une offre</button>
                <button onClick={() => setFavoritesOnly(true)} className="block hover:text-white">Mes favoris</button>
              </div>
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-[0.18em] text-lime-300">Confiance</h3>
              <div className="mt-5 space-y-3 text-sm text-white/65">
                <p>Centre d'aide</p>
                <p>Sécurité des échanges</p>
                <p>Conditions d'utilisation</p>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-4 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 Économia. Pensé pour l'économie locale africaine.</p>
            <div className="flex flex-col gap-3 sm:items-end">
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">Propulsé par</span>
                <span className="flex items-center rounded-2xl bg-white px-3 py-1.5 shadow-lg shadow-black/30 ring-1 ring-black/5">
                  <img
                    src={visionTechLogo}
                    alt="VisionTech — Voir plus loin, créer l'avenir"
                    className="h-12 w-auto"
                    loading="lazy"
                  />
                </span>
              </div>
              <p>Version prototype MVP — TOUNSI KAMMOGNE YVAN MARCEL</p>
            </div>
          </div>
        </div>
      </footer>

      <nav className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 grid grid-cols-5 rounded-2xl border border-stone-200 bg-white/95 px-1.5 py-2 shadow-2xl backdrop-blur min-[360px]:inset-x-3 min-[360px]:px-2 sm:hidden" aria-label="Navigation mobile">
        {[
          { label: "Accueil", icon: Home, action: () => window.scrollTo({ top: 0, behavior: "smooth" }) },
          {
            label: "Explorer",
            icon: Search,
            action: () => {
              setFavoritesOnly(false);
              scrollToMarketplace();
            },
          },
          { label: "Publier", icon: Plus, action: handlePublishClick, primary: true },
          { label: "Messages", icon: MessageCircle, action: () => openMessages() },
          { label: "Profil", icon: CircleUserRound, action: handleProfileClick },
        ].map(({ label, icon: Icon, action, primary }) => (
          <button
            key={label}
            type="button"
            onClick={action}
            className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] font-bold ${
              primary ? "bg-emerald-950 text-white" : "text-stone-500"
            }`}
          >
            <Icon size={primary ? 21 : 19} />
            {label}
          </button>
        ))}
      </nav>

      {!aiOpen && (
        <motion.button
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          whileHover={{ y: -3 }}
          onClick={() => setAiOpen(true)}
          className="fixed bottom-24 right-4 z-[60] flex items-center gap-2 rounded-full bg-lime-300 px-4 py-3.5 text-sm font-black text-emerald-950 shadow-xl shadow-emerald-950/20 sm:bottom-6 sm:right-6"
        >
          <WandSparkles size={19} /> <span className="hidden sm:inline">Demander à Éco</span>
        </motion.button>
      )}

      <AnimatePresence>
        {selectedProduct && (
          <ProductModal
            product={selectedProduct}
            favorite={favorites.includes(selectedProduct.id)}
            onFavorite={() => toggleFavorite(selectedProduct.id)}
            onClose={() => { setSelectedProduct(null); clearSharedRoute(); }}
            onContact={() => openMessages({ listingId: selectedProduct.databaseId, sellerName: selectedProduct.seller })}
            onOrder={async () => {
              // Commande réelle en base + séquestre (si l'annonce vient bien de Supabase).
              if (isSupabaseConfigured && selectedProduct.databaseId && selectedProduct.sellerId) {
                try {
                  const orderId = await createOrder({
                    listingId: selectedProduct.databaseId,
                    sellerId: selectedProduct.sellerId,
                    unitPrice: selectedProduct.price,
                  });
                  setPaymentOrderId(orderId);
                  showToast(`Commande créée — réglez ${selectedProduct.seller} par Mobile Money.`);
                } catch (error) {
                  showToast(error instanceof Error ? error.message : "Impossible de créer la commande.");
                  return;
                }
              } else {
                // Repli local (annonce de démonstration hors Supabase) : comportement inchangé.
                const order: Order = {
                  id: Date.now(),
                  productId: selectedProduct.id,
                  title: selectedProduct.title,
                  seller: selectedProduct.seller,
                  amount: selectedProduct.price,
                  status: "Demande envoyée",
                  date: "Aujourd'hui",
                };
                setOrders((current) => [order, ...current]);
                showToast(`Demande envoyée à ${selectedProduct.seller}.`);
              }
              // La vraie notification pour le vendeur est créée côté base par le trigger
              // orders_notify_seller — rien à pousser localement ici.
              setSelectedProduct(null);
            }}
            onReport={() => {
              setReports((current) => [{
                id: Date.now(),
                productId: selectedProduct.id,
                productTitle: selectedProduct.title,
                reason: "Cette offre a été signalée depuis la marketplace.",
                reporter: userName || "Visiteur",
                date: "À l'instant",
                status: "Ouvert",
              }, ...current]);
              setSelectedProduct(null);
              showToast("Merci. Le signalement sera examiné.");
            }}
            onShare={() => void sharePublication("offre", selectedProduct.databaseId || String(selectedProduct.id), selectedProduct.title, selectedProduct.status === "En attente")}
            onOpenSellerProfile={() => {
              if (selectedProduct.sellerId) setViewingProfileId(selectedProduct.sellerId);
              else showToast("Ce profil n'est pas encore disponible pour cette annonce de démonstration.", "neutral");
            }}
          />
        )}
        {authOpen && (
          <AuthModal
            onClose={() => setAuthOpen(false)}
            onSuccess={async (input) => {
              let resolvedName = input.name;
              if (isSupabaseConfigured) {
                if (input.mode === "register") {
                  const roleMap: Record<string, string> = { Acheteur: "buyer", Vendeur: "seller", Producteur: "producer" };
                  const { data, error } = await signUpWithEmail({
                    email: input.email,
                    password: input.password,
                    displayName: input.name,
                    role: roleMap[input.role] || "buyer",
                  });
                  if (error) throw error;
                  resolvedName = String(data.user?.user_metadata?.display_name || input.name);
                  if (!data.session) {
                    setAuthOpen(false);
                    showToast("Compte créé. Vérifiez votre e-mail, puis connectez-vous.", "neutral");
                    return;
                  }
                } else {
                  const { data, error } = await signInWithEmail(input.email, input.password);
                  if (error) throw error;
                  resolvedName = String(data.user.user_metadata?.display_name || input.email.split("@")[0]);
                }
                const member = await getCurrentMember();
                if (member) {
                  resolvedName = member.displayName;
                  setUserVerified(member.isVerified);
                  setVerificationStatus(member.verificationStatus);
                }
              }
              setUserName(resolvedName);
              setAuthOpen(false);
              if (input.mode === "login" || !isSupabaseConfigured) showToast("Votre espace Économia est prêt.");
            }}
          />
        )}
        {publishOpen && (
          <PublishModal
            onClose={() => setPublishOpen(false)}
            onPublish={async (product) => {
              let imageUrl = product.image;
              let savedInDatabase = false;
              let databaseId: string | undefined;
              if (isSupabaseConfigured) {
                try {
                  if (product.uploadFile) imageUrl = await uploadPublicImage("listings", product.uploadFile);
                  databaseId = await createDatabaseListing({
                    title: product.title,
                    category: product.category,
                    price: product.price,
                    city: product.location,
                    description: product.description,
                    availability: product.availability,
                    imageUrl,
                  });
                  savedInDatabase = true;
                } catch (error) {
                  showToast(error instanceof Error ? error.message : "L'offre n'a pas pu être enregistrée dans Supabase.", "neutral");
                }
              }
              setProducts((current) => [{ ...product, databaseId, image: imageUrl, uploadFile: undefined }, ...current]);
              setPublishOpen(false);
              setCategory("Tous");
              setFavoritesOnly(false);
              if (!isSupabaseConfigured || savedInDatabase) showToast(savedInDatabase ? "Votre offre est publiée et visible par tous. L'administration peut la masquer si elle est hors sujet." : "Votre offre est publiée en mode démonstration.");
              scrollToMarketplace();
            }}
          />
        )}
        {messagesOpen && (
          <MessagesModal
            key={messageContext?.listingId || messageContext?.sellerName || "messages"}
            onClose={() => setMessagesOpen(false)}
            initialListingId={messageContext?.listingId}
            initialSellerName={messageContext?.sellerName}
            onSent={() => showToast("Message envoyé.")}
          />
        )}
        {videoPublishOpen && (
          <PublishEducationalVideoModal
            onClose={() => setVideoPublishOpen(false)}
            onPublish={async (video) => {
              let videoUrl = video.videoUrl;
              let savedInDatabase = false;
              let databaseId: string | undefined;
              if (isSupabaseConfigured && video.uploadFile) {
                const uploaded = await uploadVideoFile(video.uploadFile);
                videoUrl = uploaded.publicUrl;
                databaseId = await createEducationalVideo({
                  title: video.title,
                  description: video.description,
                  category: video.category,
                  level: video.level,
                  videoUrl,
                  storagePath: uploaded.path,
                  duration: video.duration,
                });
                savedInDatabase = true;
              }
              setEducationalVideos((current) => [{ ...video, databaseId, videoUrl, uploadFile: undefined }, ...current]);
              setVideoCategory("Toutes");
              setVideoPublishOpen(false);
              showToast(savedInDatabase ? "Vidéo enregistrée et envoyée à la modération." : "Vidéo ajoutée en mode démonstration.");
              window.setTimeout(() => document.getElementById("media")?.scrollIntoView({ behavior: "smooth" }), 50);
            }}
          />
        )}
        {selectedVideo && <VideoPlayerModal video={selectedVideo} onClose={() => { setSelectedVideo(null); clearSharedRoute(); }} onShare={() => void sharePublication("video", selectedVideo.databaseId || String(selectedVideo.id), selectedVideo.title, selectedVideo.status === "En attente")} />}
        {notificationsOpen && (
          <NotificationsModal
            onClose={() => setNotificationsOpen(false)}
            onChanged={() => setUnreadNotifications(0)}
          />
        )}
        {profileOpen && (
          <ProfileModal
            userName={userName}
            userVerified={userVerified}
            verificationStatus={verificationStatus}
            orders={orders}
            products={products}
            onClose={() => setProfileOpen(false)}
            onPublish={() => {
              setProfileOpen(false);
              setPublishOpen(true);
            }}
            onRequestVerification={async (note) => {
              if (isSupabaseConfigured) await requestProfessionalVerification(note);
              setVerificationStatus("pending");
              showToast("Votre demande de certification a été envoyée.");
            }}
            onLogout={async () => {
              if (isSupabaseConfigured) await signOutMember();
              setUserName("");
              setUserVerified(false);
              setVerificationStatus(undefined);
              setProfileOpen(false);
              showToast("Vous êtes déconnecté.", "neutral");
            }}
          />
        )}
        {adminAccessOpen && (
          <AdminAccessModal
            onClose={() => { setAdminAccessOpen(false); clearAdminRoute(); }}
            onSuccess={async () => {
              if (isSupabaseConfigured) {
                const [databaseListings, databaseVideos, databaseVerificationRequests] = await Promise.all([
                  fetchAdminListings(),
                  fetchAdminEducationalVideos(),
                  fetchVerificationRequests(),
                ]);
                void fetchAdminStories().then(setAdminStories).catch(() => setAdminStories([]));
                const allowedCategories: Category[] = ["Agriculture", "Artisanat", "Mode", "Maison", "Services"];
                const listingStatus = (status?: string): Product["status"] => status === "published" ? "Publié" : status === "hidden" ? "Masqué" : "En attente";
                const videoStatus = (status?: string): EducationalVideo["status"] => status === "published" ? "Publié" : status === "hidden" ? "Masqué" : "En attente";
                setProducts(databaseListings.map((listing, index) => ({
                  id: 50000 + index, databaseId: listing.id, title: listing.title,
                  category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
                  price: listing.price, unit: listing.priceUnit, location: listing.city, seller: listing.seller,
                  rating: listing.rating, reviews: listing.reviews, image: listing.image || initialProducts[index % initialProducts.length].image,
                  verified: listing.verified, description: listing.description, availability: listing.availability,
                  status: listingStatus(listing.status),
                })));
                setEducationalVideos(databaseVideos.map((video, index) => ({
                  id: 60000 + index, databaseId: video.id, title: video.title, description: video.description,
                  category: video.category as EducationalVideo["category"], level: video.level as EducationalVideo["level"],
                  creator: video.creator, videoUrl: video.videoUrl, thumbnailUrl: video.thumbnailUrl,
                  duration: video.duration, views: video.views, publishedAt: video.publishedAt, status: videoStatus(video.status),
                })));
                setVerificationRequests(databaseVerificationRequests);
              }
              setAdminAccessOpen(false);
              setAdminView(true);
              window.scrollTo({ top: 0 });
            }}
          />
        )}
        {aiOpen && <AiAssistant onClose={() => setAiOpen(false)} />}
        {paymentOrderId && (
          <ManualPaymentModal
            orderId={paymentOrderId}
            initialPayment={null}
            onClose={() => setPaymentOrderId(null)}
            onChanged={() => setPaymentOrderId(null)}
          />
        )}
        {businessSpaceOpen && <BusinessSpaceModal onClose={() => setBusinessSpaceOpen(false)} />}
        {businessDirectoryOpen && (
          <BusinessDirectoryModal
            onClose={() => setBusinessDirectoryOpen(false)}
            onOpenProfile={(ownerId) => { setBusinessDirectoryOpen(false); setViewingProfileId(ownerId); }}
          />
        )}
        {viewingProfileId && (
          <PublicProfileModal
            profileId={viewingProfileId}
            isOwnProfile={viewingProfileId === currentUserId}
            onClose={() => setViewingProfileId(null)}
            onEditPage={() => { setViewingProfileId(null); setBusinessSpaceOpen(true); }}
            onOpenListing={(listingId) => {
              setViewingProfileId(null);
              const alreadyLoaded = products.find((item) => item.databaseId === listingId);
              if (alreadyLoaded) { setSelectedProduct(alreadyLoaded); return; }
              void fetchPublicListingById(listingId).then((listing) => {
                if (!listing) return;
                const allowedCategories: Category[] = ["Agriculture", "Artisanat", "Mode", "Maison", "Services"];
                const product: Product = {
                  id: Date.now(), databaseId: listing.id, title: listing.title,
                  category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
                  price: listing.price, unit: listing.priceUnit, location: listing.city, seller: listing.seller,
                  sellerId: listing.sellerId, rating: listing.rating, reviews: listing.reviews,
                  image: listing.image || initialProducts[0].image, verified: listing.verified,
                  description: listing.description, availability: listing.availability, status: "Publié",
                };
                setSelectedProduct(product);
              });
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, y: 14, x: "-50%" }}
            className={`fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] left-1/2 z-[100] flex w-max max-w-[calc(100vw-1rem)] items-center gap-2 rounded-full px-4 py-3 text-xs font-bold shadow-xl sm:bottom-7 sm:max-w-[calc(100vw-2rem)] sm:px-5 sm:text-sm ${
              toast.tone === "success" ? "bg-emerald-950 text-white" : "bg-amber-100 text-amber-950"
            }`}
          >
            {toast.tone === "success" ? <Check size={16} /> : <Bell size={16} />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
