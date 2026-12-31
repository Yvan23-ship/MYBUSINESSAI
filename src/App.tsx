import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Routes, Route, Navigate, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatedCounter } from "./components/AnimatedCounter";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bell,
  Bookmark,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Flag,
  Film,
  Heart,
  Home,
  ImagePlus,
  Inbox,
  LayoutDashboard,
  Leaf,
  LoaderCircle,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  PackageCheck,
  Play,
  Search,
  Plus,
  Send,
  Share2,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
  WandSparkles,
  Wallet,
  TrendingUp,
  X,
} from "lucide-react";
import { askEconomiaAssistant, getOrCreateConversation, loadConversationMessages, saveConversationMessage, verifyListingDraft, extractSearchCriteria, type AiMessage, type ListingVerification } from "./lib/ai";
import { resolveCityCoordinates, jitterFromId } from "./lib/geo";
import LeafletMap from "./components/LeafletMap";
import visionTechLogo from "./assets/visiontech-logo.jpg";
import { ModalShell } from "./components/ModalShell";
import { VideoWatermark } from "./components/VideoWatermark";
import { ListingGallery } from "./components/ListingGallery";
import { BoostModal } from "./components/BoostModal";
import { Zap } from "lucide-react";
import { burnInEconomiaWatermark, isVideoFile } from "./lib/watermark";
import { generateSealCode, registerWatermarkSeal } from "./lib/seals";
import { ManualPaymentModal } from "./components/ManualPaymentModal";
import { HomePage } from "./pages/HomePage";
import { OpportunitesPage } from "./pages/OpportunitesPage";
import { SavoirFairePage } from "./pages/SavoirFairePage";
import { PublierPage } from "./pages/PublierPage";
import { MessagesPage } from "./pages/MessagesPage";
import { VerifySealPage } from "./pages/VerifySealPage";
import { ProfilPage } from "./pages/ProfilPage";
import { OpportunityComposer } from "./components/OpportunityComposer";
import { categories, allowedCategories, formatPrice, type Category, type Product, type Order } from "./lib/marketplace";
import { type EducationalVideo, videoCategories, formatDuration, getDriveEmbedUrl } from "./components/EducationalVideos";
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
  fetchPlatformSettings,
  fetchAdminPayments,
  adminValidatePayment,
  adminRejectPayment,
  savePlatformSettings,
  manualPaymentStatusLabel,
  type AdminManualPayment,
  fetchPublicProfile,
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
  signUpWithEmail,
  signOutMember,
  submitDoubleScan,
  reviewDoubleScan,
  getVerificationDocumentUrl,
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
  uploadBusinessMedia,
  fetchBusinessDirectory,
  incrementVideoView,
  type PlatformStats,
  type Testimonial,
  type BusinessProfile,
  type BusinessStats,
  type BusinessPost,
  type DirectoryBusiness,
} from "./lib/database";
import { BusinessPostCard } from "./components/BusinessPostCard";
import { BootSplash } from "./components/BootSplash";
import { ScrollProgress } from "./components/ScrollProgress";
import { GlobalSearch } from "./components/GlobalSearch";
import { AdminAccessModal } from "./components/AdminAccessModal";
import { AdminSessionBar } from "./components/AdminSessionBar";
import { ModerationPanel } from "./components/ModerationPanel";
import { PlatformSettingsPanel } from "./components/PlatformSettingsPanel";
import { TreasuryPanel } from "./components/TreasuryPanel";
import { AnalyticsPanel } from "./components/AnalyticsPanel";
import { SupportPanel } from "./components/SupportPanel";
import { ModeSwitch } from "./components/ModeSwitch";
import { fetchMyMode, switchMode, userModeLabel, fetchPreservedSnapshot, type UserMode, type PreservedSnapshot } from "./lib/userMode";
import { currentAssuranceLevel, heartbeatAdminSession, readStoredAdminSession, closeAdminSession, fetchMyAdminRoles, signOutAdmin, type AdminRole, type AdminSessionInfo } from "./lib/adminSecurity";
import { LanguageToggle } from "./components/LanguageToggle";
import { useLanguage } from "./lib/i18n";
import { AdminSearch, type AdminSearchTarget } from "./components/AdminSearch";

// Le type Notification local a été retiré : les notifications viennent désormais
// systématiquement de la table Supabase notifications (voir NotificationRow, lib/notifications.ts).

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
function TrustBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-800 ring-1 ring-inset ring-emerald-200">
      <BadgeCheck size={11} /> {label}
    </span>
  );
}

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
  onReviewVerification: (id: string, decision: "approved" | "rejected", reason?: string) => Promise<void> | void;
  onCreateCertifiedUser: (input: { displayName: string; email: string; password: string; role: string }) => Promise<void> | void;
  onToggleUserVerification: (id: number) => void;
  onToggleUserStatus: (id: number) => void;
  onResolveReport: (id: number) => void;
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<"overview" | "products" | "videos" | "stories" | "users" | "verification" | "reports" | "disputes" | "payments" | "settings">("overview");
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [docError, setDocError] = useState("");
  const openVerificationDoc = async (path?: string) => {
    if (!path) return;
    setDocError("");
    try {
      const url = /^https?:\/\//.test(path) ? path : await getVerificationDocumentUrl(path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      setDocError(error instanceof Error ? error.message : "Accès au document impossible.");
    }
  };
  // Palette de commande admin : Ctrl/Cmd + K — sauts instantanés vers une section.
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && (event.key === "k" || event.key === "K")) {
        event.preventDefault();
        setSearchOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const goToSection = (target: AdminSearchTarget) => {
    setTab(target);
    setSearchOpen(false);
    window.scrollTo({ top: 0 });
  };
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
    { value: "settings" as const, label: "Réglages", icon: Settings },
  ];
  const metrics: { label: string; value: number; icon: LucideIcon; note: string }[] = [
    { label: "Utilisateurs", value: users.length, icon: Users, note: `${users.filter((user) => user.verified).length} membres vérifiés` },
    { label: "Offres actives", value: products.filter((product) => product.status !== "Masqué").length, icon: Store, note: "Catalogue public" },
    { label: "Stories actives", value: stories.length, icon: Play, note: "Expiration sous 24 h" },
    { label: "Vidéos à vérifier", value: videos.filter((video) => video.status === "En attente").length, icon: Film, note: "Économia Media" },
    { label: "À modérer", value: openReports.length, icon: Flag, note: "Action recommandée" },
  ];
  const queueItems = [
    { label: "Certifications à examiner", count: verificationRequests.filter((request) => request.status === "pending").length, tab: "verification" as const, icon: UserCheck, tone: "bg-amber-400/15 text-amber-300" },
    { label: "Vidéos à valider", count: videos.filter((video) => video.status === "En attente").length, tab: "videos" as const, icon: Film, tone: "bg-sky-400/15 text-sky-300" },
    { label: "Stories à modérer", count: stories.filter((story) => story.status === "pending").length, tab: "stories" as const, icon: Play, tone: "bg-violet-400/15 text-violet-300" },
    { label: "Signalements ouverts", count: openReports.length, tab: "reports" as const, icon: Flag, tone: "bg-rose-400/15 text-rose-300" },
  ];
  const queueTotal = queueItems.reduce((total, item) => total + item.count, 0);

  return (
    <div className="min-h-screen bg-[#f3f5f1] text-stone-900">
      <AdminSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        products={products}
        videos={videos}
        users={users}
        verificationRequests={verificationRequests}
        reports={reports}
        onNavigate={goToSection}
      />
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/90 backdrop-blur-xl">
        <div className="flex h-16 items-center justify-between px-4 sm:px-7">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="grid h-10 w-10 place-items-center rounded-full bg-stone-100" aria-label="Retour au site"><ArrowLeft size={19} /></button>
            <Logo compactOnMobile />
            <span className="hidden rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-emerald-800 sm:block">Administration</span>
          </div>
          <div className="flex items-center gap-3">
            <LanguageToggle tone="onLight" />
            <button onClick={() => setSearchOpen(true)} className="grid h-10 w-10 place-items-center rounded-full bg-stone-100 transition hover:bg-stone-200" aria-label={t("as.searchAria")} title="Ctrl+K"><Search size={18} /></button>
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
                  <div className="flex items-center justify-between gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-lime-300 text-emerald-950"><Inbox size={20} /></span>
                    {queueTotal > 0
                      ? <span className="rounded-full bg-lime-300 px-3 py-1.5 text-[11px] font-black uppercase tracking-wide text-emerald-950">{queueTotal} à traiter</span>
                      : <span className="rounded-full bg-emerald-900 px-3 py-1.5 text-[11px] font-black uppercase tracking-wide text-lime-300">Tout est traité</span>}
                  </div>
                  <h2 className="mt-5 font-display text-2xl font-semibold">File d'attente</h2>
                  <p className="mt-1.5 text-sm leading-6 text-white/60">Ce qui attend votre validation, dans l'ordre de priorité.</p>
                  {queueTotal > 0 ? (
                    <div className="mt-5 space-y-2">
                      {queueItems.filter((item) => item.count > 0).map(({ label, count, tab: target, icon: Icon, tone }) => (
                        <button key={label} onClick={() => setTab(target)} className="flex w-full items-center gap-3 rounded-xl bg-white/5 p-3 text-left transition hover:bg-white/10">
                          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${tone}`}><Icon size={17} /></span>
                          <span className="min-w-0 flex-1 text-sm font-bold text-white/85">{label}</span>
                          <span className="grid h-7 min-w-7 place-items-center rounded-full bg-white/10 px-2 text-xs font-black text-lime-300">{count}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-emerald-800 bg-emerald-900/40 p-6 text-center">
                      <CheckCircle2 size={28} className="text-lime-300" />
                      <p className="text-sm font-bold leading-6 text-white/85">Certifications, vidéos, stories et signalements : la plateforme est à jour.</p>
                    </div>
                  )}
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
              <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Confiance professionnelle — Double Scan</p>
              <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Certification des vendeurs</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">Deux portes. <span className="font-bold text-stone-700">Scan 1 — analyse automatique</span> (score explicable, calculé côté serveur). <span className="font-bold text-stone-700">Scan 2 — vous</span> : seul un humain Modération (MFA) peut accorder le badge, et chaque décision est journalisée.</p>
              {docError && <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700">{docError}</p>}
              <div className="mt-8 space-y-4">
                {verificationRequests.length ? verificationRequests.map((request) => {
                  const scan = request.aiScan;
                  const scoreTone = !scan ? "bg-stone-100 text-stone-500" : scan.verdict === "pass" ? "bg-emerald-100 text-emerald-800" : scan.verdict === "review" ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800";
                  return (
                    <div key={request.id} className={`rounded-2xl border bg-white p-5 ${request.status === "pending" ? "border-amber-200" : "border-stone-200 opacity-70"}`}>
                      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-800"><UserCheck size={19} /></span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2"><p className="font-black">{request.displayName}</p><span className="rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-bold">{request.role}</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${request.status === "pending" ? "bg-amber-50 text-amber-700" : request.status === "approved" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{request.status}</span>{scan && <span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${scoreTone}`}>IA {scan.score}/100 · {scan.verdict === "pass" ? "feu vert" : scan.verdict === "review" ? "à vérifier" : "dossier faible"}</span>}</div>
                          <p className="mt-2 text-sm leading-6 text-stone-600">{request.note}</p>
                          <p className="mt-1 text-xs text-stone-400">{request.city || "Localisation non renseignée"} · {request.createdAt}</p>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {request.documentUrl && <button onClick={() => void openVerificationDoc(request.documentUrl)} className="rounded-lg border border-stone-200 px-3 py-2 text-[11px] font-bold text-emerald-900 transition hover:border-emerald-500">📄 Pièce d'identité</button>}
                            {request.documentUrl2 && <button onClick={() => void openVerificationDoc(request.documentUrl2)} className="rounded-lg border border-stone-200 px-3 py-2 text-[11px] font-bold text-emerald-900 transition hover:border-emerald-500">📄 Justificatif d'activité</button>}
                          </div>
                          {scan && (
                            <div className="mt-3 rounded-xl border border-stone-100 bg-stone-50 p-3">
                              <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-black uppercase tracking-[0.16em] text-stone-500">Scan 1 — Détail IA</span><span className="text-[10px] font-bold text-stone-400">{scan.reasons.filter((r) => r.ok).length}/{scan.reasons.length} critères</span></div>
                              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-200"><div className={`h-full rounded-full ${scan.verdict === "pass" ? "bg-emerald-600" : scan.verdict === "review" ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${scan.score}%` }} /></div>
                              <ul className="mt-2 grid gap-1 text-[11px] leading-5 text-stone-600 min-[480px]:grid-cols-2">{scan.reasons.map((reason, index) => <li key={index} className="flex items-start gap-1.5"><span className={reason.ok ? "text-emerald-700" : "text-stone-400"}>{reason.ok ? "✓" : "○"}</span><span>{reason.label}</span></li>)}</ul>
                            </div>
                          )}
                          {rejectingId === request.id && (
                            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
                              <label className="block text-[11px] font-bold text-rose-900">Motif du refus (obligatoire, ≥ 10 caractères)<textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={2} className="mt-1 w-full resize-none rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs outline-none focus:border-rose-400" placeholder="Ex : la pièce d'identité est illisible / le justificatif ne correspond pas à l'activité déclarée…" /></label>
                              <div className="mt-2 flex gap-2"><button disabled={reviewBusy || rejectReason.trim().length < 10} onClick={async () => { setReviewBusy(true); try { await onReviewVerification(request.id, "rejected", rejectReason); setRejectingId(null); setRejectReason(""); } finally { setReviewBusy(false); } }} className="rounded-lg bg-rose-700 px-4 py-2 text-[11px] font-black text-white disabled:opacity-40">Confirmer le refus</button><button onClick={() => { setRejectingId(null); setRejectReason(""); }} className="rounded-lg px-4 py-2 text-[11px] font-bold text-stone-500">Annuler</button></div>
                            </div>
                          )}
                        </div>
                        {request.status === "pending" && rejectingId !== request.id && (
                          <div className="grid shrink-0 grid-cols-2 gap-2 lg:grid-cols-1">
                            <button disabled={reviewBusy} onClick={async () => { setReviewBusy(true); try { await onReviewVerification(request.id, "approved"); } finally { setReviewBusy(false); } }} className="min-h-11 rounded-xl bg-emerald-950 px-4 text-xs font-black text-white disabled:opacity-50">Certifier</button>
                            <button disabled={reviewBusy} onClick={() => setRejectingId(request.id)} className="min-h-11 rounded-xl bg-rose-50 px-4 text-xs font-black text-rose-700 disabled:opacity-50">Refuser…</button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }) : <div className="rounded-2xl border border-stone-200 bg-white py-16 text-center text-sm text-stone-500">Aucune demande de certification pour l'instant.</div>}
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
          {tab === "settings" && <PlatformSettingsPanel />}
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
                <span className="text-xs text-white/45">MP4, WebM ou MOV · 50 Mo maximum · insigne Économia gravé automatiquement (≤ 3 min)</span>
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
function VideoPlayerModal({ video, related, onOpenRelated, onClose, onShare, onBoost }: { video: EducationalVideo; related: EducationalVideo[]; onOpenRelated: (video: EducationalVideo) => void; onClose: () => void; onShare: () => void; onBoost?: () => void }) {
  const driveEmbedUrl = getDriveEmbedUrl(video.videoUrl);
  const storageKey = "economia-saved-videos";
  const [saved, setSaved] = useState<boolean>(() => {
    try { return (JSON.parse(localStorage.getItem(storageKey) ?? "[]") as number[]).includes(video.id); } catch { return false; }
  });

  useEffect(() => {
    try { setSaved((JSON.parse(localStorage.getItem(storageKey) ?? "[]") as number[]).includes(video.id)); } catch { setSaved(false); }
    // Mémorise la dernière vidéo regardée (reprise possible depuis /savoir-faire)
    try {
      localStorage.setItem("economia-last-video", JSON.stringify({
        databaseId: video.databaseId ?? null,
        id: video.id,
        title: video.title,
        thumbnailUrl: video.thumbnailUrl ?? null,
        at: Date.now(),
      }));
    } catch { /* stockage indisponible */ }
    // Compteur de vues réel (fonction SQL increment_video_view)
    if (video.databaseId) void incrementVideoView(video.databaseId).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.databaseId, video.id]);

  const toggleSave = () => {
    try {
      const current = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as number[];
      const next = saved ? current.filter((entry) => entry !== video.id) : [...current, video.id];
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSaved(!saved);
    } catch { setSaved(!saved); }
  };

  return (
    <ModalShell onClose={onClose} label={video.title} wide>
      <div className="relative bg-black sm:rounded-t-[2rem]">
        {/* Halo ambiant : vignette de l'affiche diffusée en arrière-plan */}
        {video.thumbnailUrl && (
          <img src={video.thumbnailUrl} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl" />
        )}
        <div className="relative">
          {driveEmbedUrl ? (
            <iframe
              src={driveEmbedUrl}
              allow="autoplay"
              allowFullScreen
              className="aspect-video max-h-[70dvh] w-full"
              title={video.title}
            />
          ) : (
            <>
              <video src={video.videoUrl} poster={video.thumbnailUrl} controls autoPlay playsInline preload="metadata" className="aspect-video max-h-[70dvh] w-full object-contain" />
              <VideoWatermark />
            </>
          )}
        </div>
      </div>
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] min-[380px]:p-7 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-[0.12em] text-emerald-700">
          <span className="rounded-full bg-emerald-50 px-3 py-1">{video.category}</span>
          <span className="rounded-full bg-stone-100 px-3 py-1 text-stone-500">{video.level}</span>
          <span className="rounded-full bg-stone-100 px-3 py-1 text-stone-500">{formatDuration(video.duration)}</span>
        </div>
        <h2 className="mt-4 text-balance font-display text-2xl font-semibold leading-tight text-emerald-950 sm:text-4xl">{video.title}</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-stone-600 sm:text-base">{video.description}</p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-5">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald-950 text-xs font-black text-lime-300">{video.creator.slice(0, 2).toUpperCase()}</span>
            <div>
              <p className="text-sm font-bold text-stone-900">{video.creator}</p>
              <p className="text-xs text-stone-400">{(video.views + 1).toLocaleString("fr-FR")} vues · {video.publishedAt}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={onShare} className="flex min-h-11 items-center gap-2 rounded-full border border-stone-200 px-5 text-xs font-black text-stone-600 transition hover:border-emerald-700 hover:text-emerald-900"><Share2 size={16} /> Partager</button>
            {onBoost && <button onClick={onBoost} className="flex min-h-11 items-center gap-2 rounded-full bg-emerald-950 px-5 text-xs font-black text-lime-300 transition hover:bg-emerald-800"><Zap size={16} /> Booster ma vidéo</button>}
            <button
              onClick={toggleSave}
              aria-pressed={saved}
              className={`flex min-h-11 items-center gap-2 rounded-full border px-5 text-xs font-black transition ${saved ? "border-emerald-950 bg-emerald-950 text-lime-300" : "border-stone-200 text-stone-600 hover:border-emerald-700 hover:text-emerald-900"}`}
            >
              <Bookmark size={16} fill={saved ? "currentColor" : "none"} /> {saved ? "Enregistrée" : "Enregistrer"}
            </button>
          </div>
        </div>

        {related.length > 0 && (
          <div className="mt-7 border-t border-stone-200 pt-6">
            <p className="text-[11px] font-black uppercase tracking-[0.18em] text-emerald-700">À regarder ensuite</p>
            <div className="no-scrollbar -mx-1 mt-4 flex gap-4 overflow-x-auto px-1 pb-2">
              {related.map((item) => (
                <button key={item.id} onClick={() => onOpenRelated(item)} className="group w-44 shrink-0 text-left sm:w-52">
                  <span className="relative block aspect-video overflow-hidden rounded-xl bg-emerald-950">
                    {item.thumbnailUrl ? (
                      <img src={item.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-lime-300"><Play size={22} fill="currentColor" /></span>
                    )}
                    <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-black text-white">{formatDuration(item.duration)}</span>
                  </span>
                  <span className="mt-2 line-clamp-2 block text-xs font-bold leading-snug text-stone-800 transition group-hover:text-emerald-900">{item.title}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-stone-400">{item.creator} · {item.views.toLocaleString("fr-FR")} vues</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}


// Compteur animé (monte progressivement quand il entre dans l'écran).
// Utilisé sur l'accueil et le dashboard admin — toujours avec de vraies données.
// ------------------------------------------------------------------
// Ma page : chaque compte a désormais automatiquement sa page (créée à l'inscription,
// voir migration 202608280004). Reste ici le tableau de bord avec vraies statistiques.
// ------------------------------------------------------------------

// Une publication (photo/vidéo) avec ses commentaires, dépliables au clic.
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
        let fileToUpload = file;
        let postSeal: string | undefined;
        if (preview.type === "video" && isVideoFile(file)) {
          postSeal = generateSealCode();
          const branded = await burnInEconomiaWatermark(file, { sealCode: postSeal });
          if (branded.burnedIn) fileToUpload = branded.file;
          else { setError("Insigne gravé impossible — la vidéo sera publiée avec l'insigne à l'écran uniquement."); postSeal = undefined; }
        }
        mediaUrl = await uploadBusinessMedia("business-posts", fileToUpload);
        mediaType = preview.type;
        if (postSeal && mediaUrl) void registerWatermarkSeal({ code: postSeal, kind: "business_post", title: content.trim().slice(0, 80) || "Publication entreprise", mediaUrl }).catch(() => undefined);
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
      <p className="mt-2 text-[10px] leading-4 text-stone-400">Les vidéos reçoivent automatiquement l'insigne Économia, gravé dans le fichier — même partagées ailleurs, elles affichent votre marque.</p>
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
  const [preserve, setPreserve] = useState<PreservedSnapshot | null>(null);

  const refreshPosts = () => {
    setPostsLoading(true);
    fetchBusinessPosts(currentBusiness.id).then(setPosts).finally(() => setPostsLoading(false));
  };

  useEffect(() => {
    fetchBusinessStats().then(setStats).catch(() => setErrorMessage("Statistiques indisponibles pour le moment."));
    fetchPreservedSnapshot().then(setPreserve).catch(() => undefined);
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
    { label: "CA encaissé (Escrow)", value: stats.totalRevenue, icon: ShoppingCart, isCurrency: true },
    { label: "Vues de mes annonces", value: stats.viewsTotal, icon: Eye },
    { label: "Favoris reçus", value: stats.favoritesTotal, icon: Heart },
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

      {/* Cockpit trésorerie + réputation (données réelles) */}
      <div className="mt-5 grid gap-3 sm:grid-cols-[1.4fr_1fr]">
        <div className="relative overflow-hidden rounded-2xl bg-emerald-950 p-4 text-white">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-lime-400/15 blur-3xl" />
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-lime-300/90">Ma trésorerie</p>
          <p className="mt-2 font-display text-3xl font-black tabular-nums text-white">{preserve?.walletBalance != null ? formatPrice(Number(preserve.walletBalance)) : "—"}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-white/55"><Wallet size={11} className="text-lime-300/80" /> Solde disponible · conservé quel que soit le mode</p>
        </div>
        <div className="rounded-2xl border border-emerald-900/15 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-800/80">Trust Score</p>
            <ShieldCheck size={16} className="text-emerald-700" />
          </div>
          <p className="mt-1 font-display text-3xl font-black tabular-nums text-emerald-950">{preserve?.trustScore ?? 50}<span className="text-base font-bold text-stone-400">/100</span></p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-lime-400 transition-all duration-700" style={{ width: `${Math.min(100, Math.max(0, preserve?.trustScore ?? 50))}%` }} /></div>
          <p className="mt-1.5 text-[10px] font-semibold text-stone-500">{(preserve?.trustScore ?? 50) >= 75 ? "Niveau Top Vendeur atteint" : `Encore ${Math.max(0, 75 - (preserve?.trustScore ?? 50))} pts pour le badge Top Vendeur`}</p>
        </div>
      </div>

      <p className="mt-8 text-xs font-black uppercase tracking-[0.14em] text-emerald-700">Tableau de bord (données réelles)</p>
      {!stats ? (
        <div className="py-10 text-center"><LoaderCircle size={20} className="mx-auto animate-spin text-stone-400" /></div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

      {stats && (() => {
        const trust = preserve?.trustScore ?? 50;
        const suggestions: Array<{ icon: LucideIcon; tone: string; text: string }> = [];
        if (stats.pendingOrders > 0) suggestions.push({ icon: PackageCheck, tone: "bg-amber-50 text-amber-700 border-amber-200", text: `${stats.pendingOrders} commande(s) attendent votre confirmation — l'Escrow patiente, le client non.` });
        if (stats.activeListings === 0) suggestions.push({ icon: Store, tone: "bg-rose-50 text-rose-700 border-rose-200", text: "Aucune annonce active — publiez votre premier produit pour ouvrir la boutique." });
        if (stats.completedOrders < 5) suggestions.push({ icon: TrendingUp, tone: "bg-emerald-50 text-emerald-800 border-emerald-200", text: `Plus que ${5 - stats.completedOrders} vente(s) complétée(s) pour les 5 transactions du badge Top Vendeur.` });
        if (trust < 75) suggestions.push({ icon: ShieldCheck, tone: "bg-lime-50 text-lime-800 border-lime-200", text: `Trust Score à ${trust}/100 — honorez vos commandes pour franchir le palier 75.` });
        if (stats.viewsTotal === 0 && stats.activeListings > 0) suggestions.push({ icon: Eye, tone: "bg-stone-50 text-stone-600 border-stone-200", text: "Vos annonces n'ont pas encore été vues — partagez votre page sur WhatsApp pour amorcer la pompe." });
        if (stats.averageRating >= 4 && stats.reviewsCount >= 3) suggestions.push({ icon: Star, tone: "bg-emerald-50 text-emerald-800 border-emerald-200", text: `Réputation ${stats.averageRating.toFixed(1)}/5 sur ${stats.reviewsCount} avis — mettez-la en avant dans vos publications.` });
        const shown = suggestions.slice(0, 3);
        const funnel = [
          { label: "Vues", value: stats.viewsTotal },
          { label: "Favoris", value: stats.favoritesTotal },
          { label: "Commandes", value: stats.pendingOrders + stats.completedOrders },
        ];
        const funnelMax = Math.max(1, ...funnel.map((step) => step.value));
        return (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-800/80">À faire aujourd'hui</p>
              {shown.length ? (
                <ul className="mt-2 space-y-2">
                  {shown.map((item, index) => (
                    <li key={index} className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-[11px] font-semibold leading-5 ${item.tone}`}>
                      <item.icon size={15} className="mt-0.5 shrink-0" />
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] font-semibold text-emerald-800"><CheckCircle2 size={15} /> Tout est en ordre — votre boutique tourne rond.</p>
              )}
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-800/80">Tunnel d'achat</p>
              <ol className="mt-3 space-y-2.5">
                {funnel.map((step, index) => (
                  <li key={index}>
                    <div className="flex items-baseline justify-between text-[11px]">
                      <span className="font-semibold text-stone-600">{step.label}</span>
                      <span className="font-display text-sm font-black tabular-nums text-emerald-950">{step.value.toLocaleString("fr-FR")}</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-gradient-to-r from-emerald-700 to-lime-400 transition-all duration-700" style={{ width: `${Math.max(3, (step.value / funnelMax) * 100)}%` }} /></div>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[10px] leading-4 text-stone-400">Vues → Favoris → Commandes, calculé sur vos annonces réelles. L'Escrow protège chaque transaction jusqu'à la livraison.</p>
            </div>
          </div>
        );
      })()}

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

function AuthModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (input: { name: string; email: string; password: string; role: string; mode: "register" | "login" }) => Promise<void> | void;
}) {
  const { t } = useLanguage();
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
      setError(submitError instanceof Error ? submitError.message : t("auth.errorFallback"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell onClose={onClose} label={t("auth.label")}>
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
              {item === "register" ? t("auth.tabRegister") : t("auth.tabLogin")}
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
            {mode === "register" ? t("auth.registerTitle") : t("auth.loginTitle")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">
            {mode === "register"
              ? t("auth.registerBody")
              : t("auth.loginBody")}
          </p>
        </div>

        <form onSubmit={submit} className="mt-7 space-y-4">
          {mode === "register" && (
            <>
              <label className="block text-sm font-semibold text-stone-700">
                {t("auth.name")}
                <input
                  name="name"
                  required
                  placeholder={t("auth.namePlaceholder")}
                  className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
                />
              </label>
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-stone-700">{t("auth.goal")}</legend>
                <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
                  {([["Acheteur", "auth.roleBuyer"], ["Vendeur", "auth.roleSeller"], ["Producteur", "auth.roleProducer"]] as const).map(([value, key]) => (
                    <button
                      type="button"
                      key={value}
                      onClick={() => setRole(value)}
                      className={`rounded-xl border px-2 py-3 text-xs font-bold transition ${
                        role === value
                          ? "border-emerald-800 bg-emerald-50 text-emerald-900"
                          : "border-stone-200 bg-white text-stone-500 hover:border-stone-300"
                      }`}
                    >
                      {t(key)}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <label className="block text-sm font-semibold text-stone-700">
            {t("auth.email")}
            <input
              name="contact"
              type="email"
              required
              placeholder={t("auth.emailPlaceholder")}
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          <label className="block text-sm font-semibold text-stone-700">
            {t("auth.password")}
            <input
              type="password"
              name="password"
              minLength={6}
              required
              placeholder={t("auth.passwordPlaceholder")}
              className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100"
            />
          </label>
          {error && <p className="text-xs font-bold text-rose-700">{error}</p>}
          <button disabled={loading} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 py-4 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60">
            {loading ? <LoaderCircle size={17} className="animate-spin" /> : mode === "register" ? t("auth.submitRegister") : t("auth.submitLogin")}
            {!loading && <ArrowRight size={17} />}
          </button>
          <p className="text-center text-xs leading-5 text-stone-400">
            {t("auth.terms")}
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
  const [previews, setPreviews] = useState<string[]>([]);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);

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
        previews[0] ||
        "https://images.pexels.com/photos/20164065/pexels-photo-20164065.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=800&w=1000",
      photos: previews.length ? previews : undefined,
      verified: false,
      description,
      availability: "Nouvelle publication",
      status: "En attente",
      uploadFiles: photoFiles,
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

        <div className="mt-7">
          <div className="grid grid-cols-4 gap-2">
            {previews.map((src, index) => (
              <div key={index} className={`relative aspect-square overflow-hidden rounded-xl border ${index === 0 ? "col-span-2 row-span-2 border-lime-400" : "border-stone-200"}`}>
                <img src={src} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
                {index === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-emerald-950/80 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-lime-300">Principale</span>}
                <button type="button" onClick={() => { setPreviews((p) => p.filter((_, i) => i !== index)); setPhotoFiles((f) => f.filter((_, i) => i !== index)); }} aria-label="Retirer la photo" className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white"><X size={13} /></button>
              </div>
            ))}
            {previews.length < 8 && (
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/60 text-emerald-800 transition hover:bg-emerald-50">
                <ImagePlus size={22} />
                <span className="text-[10px] font-bold">{previews.length ? "Ajouter" : "Ajouter des photos"}</span>
                <span className="text-[9px] text-stone-500">{previews.length}/8</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    const room = 8 - previews.length;
                    const accepted = files.slice(0, room);
                    setPhotoFiles((current) => [...current, ...accepted]);
                    setPreviews((current) => [...current, ...accepted.map((file) => URL.createObjectURL(file))]);
                    event.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
          <p className="mt-2 text-[11px] text-stone-500">Jusqu'à 8 photos — la première est la principale. Vos acheteurs verront une galerie façon Alibaba avec zoom.</p>
        </div>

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
        <ListingGallery photos={product.photos && product.photos.length ? product.photos : product.image ? [product.image] : []} title={product.title} />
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

export default function App() {
  const { t } = useLanguage();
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
  const [adminAccessOpen, setAdminAccessOpen] = useState(false);
  const [adminView, setAdminView] = useState(false);
  const [adminRoles, setAdminRoles] = useState<AdminRole[]>([]);
  const [activeMode, setActiveMode] = useState<UserMode | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSessionInfo | null>(null);
  const [reports, setReports] = useState<Report[]>(initialReports);
  const [adminStories, setAdminStories] = useState<Story[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>(initialAdminUsers);
  const [aiOpen, setAiOpen] = useState(false);
  const [educationalVideos, setEducationalVideos] = useState<EducationalVideo[]>(initialEducationalVideos);
  const [selectedVideo, setSelectedVideo] = useState<EducationalVideo | null>(null);
  const [boostTarget, setBoostTarget] = useState<{ type: "listing" | "educational_video"; id: string; title: string } | null>(null);
  const [videoPublishOpen, setVideoPublishOpen] = useState(false);
  const [platformStats, setPlatformStats] = useState<PlatformStats>({ totalUsers: 0, totalListings: 0, categoryCounts: {} });
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [businessDirectoryOpen, setBusinessDirectoryOpen] = useState(false);
  const [businessSpaceOpen, setBusinessSpaceOpen] = useState(false);
  const [opportunityComposerOpen, setOpportunityComposerOpen] = useState(false);
  const deepLinkHandled = useRef(false);
  const navigate = useNavigate();
  const routeLocation = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("admin") !== "1") return;
    if (!isSupabaseConfigured) { setAdminAccessOpen(true); return; }
    // Reprise silencieuse : session AAL2 (MFA) encore valide + battement serveur OK →
    // l'espace admin rouvre sans tout re-demander. Sinon → formulaire de connexion.
    void (async () => {
      try {
        const level = await currentAssuranceLevel();
        const stored = readStoredAdminSession();
        if (level.current === "aal2" && stored && (await heartbeatAdminSession(stored.sessionId))) {
          const roles = await fetchMyAdminRoles();
          if (roles.length > 0) {
            setAdminSession(stored);
            setAdminRoles(roles);
            setAdminView(true);
            return;
          }
        }
        if (stored) await closeAdminSession(stored.sessionId).catch(() => undefined);
      } catch {
        // retombe sur le formulaire de connexion sécurisé
      }
      setAdminAccessOpen(true);
    })();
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
        void fetchMyMode().then(setActiveMode).catch(() => setActiveMode(null));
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

  // Header qui se densifie au scroll (ombre renforcée une fois la page descendue)
  const [headerElevated, setHeaderElevated] = useState(false);
  useEffect(() => {
    const onScroll = () => setHeaderElevated(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Palette de commande : Ctrl/Cmd + K ouvre la recherche globale (l'admin a sa propre palette)
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    if (adminView) return; // l'espace admin gère son propre Ctrl/Cmd+K
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && (event.key === "k" || event.key === "K")) {
        event.preventDefault();
        setSearchOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [adminView]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void fetchPublicListings()
      .then((databaseListings) => {
        if (!databaseListings.length) return;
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
          photos: listing.photos,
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
    const pageKey = params.get("page");

    if (offerKey) {
      const localProduct = initialProducts.find((product) => String(product.id) === offerKey);
      if (localProduct) setSelectedProduct(localProduct);
      else if (isSupabaseConfigured) {
        void fetchPublicListingById(offerKey).then((listing) => {
          if (!listing) { showToast("Cette offre n'est pas disponible ou attend encore sa validation.", "neutral"); return; }
          const product: Product = {
            id: Date.now(), databaseId: listing.id, title: listing.title,
            category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
            price: listing.price, unit: listing.priceUnit, location: listing.city, seller: listing.seller,
            rating: listing.rating, reviews: listing.reviews, image: listing.image || initialProducts[0].image, photos: listing.photos,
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
    } else if (pageKey) {
      // Lien partagé vers une page entreprise publique (?page=<ownerId>)
      setViewingProfileId(pageKey);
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

  const goHome = () => {
    if (routeLocation.pathname !== "/") navigate("/");
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const scrollToMarketplace = () => {
    if (routeLocation.pathname !== "/") {
      navigate("/", { state: { scrollTo: "marketplace" } });
      return;
    }
    window.setTimeout(
      () => document.getElementById("marketplace")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      30,
    );
  };

  // Remise à zéro du scroll à chaque changement de route (ou défilement vers le
  // marketplace quand la navigation le demande explicitement).
  const routeState = routeLocation.state as { scrollTo?: string } | null;
  useEffect(() => {
    if (routeState?.scrollTo) {
      window.setTimeout(() => document.getElementById(routeState.scrollTo as string)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
      return;
    }
    window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeLocation.pathname, routeState?.scrollTo]);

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

  // Célébration discrète façon app sociale sur les étapes importantes.
  const fireConfetti = () => {
    try {
      confetti({
        particleCount: 55,
        spread: 80,
        startVelocity: 26,
        scalar: 0.82,
        ticks: 150,
        origin: { y: 0.82 },
        disableForReducedMotion: true,
        colors: ["#bef264", "#064e3b", "#f59e0b", "#34d399", "#ffffff"],
      });
    } catch {
      // la célébration ne doit jamais bloquer une action
    }
  };

  const showToast = (message: string, tone: "success" | "neutral" = "success", celebrate = false) => {
    if (celebrate && tone === "success") fireConfetti();
    setToast({ message, tone });
  };

  // Ouvre une annonce par son identifiant de base (stories, liens partagés) :
  // réutilise l'annonce déjà chargée sinon va la chercher dans Supabase.
  const openListingById = (listingId: string) => {
    const alreadyLoaded = products.find((item) => item.databaseId === listingId);
    if (alreadyLoaded) { setSelectedProduct(alreadyLoaded); return; }
    void fetchPublicListingById(listingId).then((listing) => {
      if (!listing) return;
      const product: Product = {
        id: Date.now(), databaseId: listing.id, title: listing.title,
        category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
        price: listing.price, unit: listing.priceUnit, location: listing.city, seller: listing.seller,
        sellerId: listing.sellerId, rating: listing.rating, reviews: listing.reviews,
        image: listing.image || initialProducts[0].image, photos: listing.photos, verified: listing.verified,
        description: listing.description, availability: listing.availability, status: "Publié",
      };
      setSelectedProduct(product);
    });
  };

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

  const shareBusiness = async (ownerId: string, name: string) => {
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set("page", ownerId);
    try {
      if (navigator.share) await navigator.share({ title: `${name} · Économia`, text: `Découvrez la page de ${name} sur Économia.`, url: url.toString() });
      else {
        await navigator.clipboard.writeText(url.toString());
        showToast("Lien copié. Vous pouvez maintenant le partager.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      showToast("Impossible de partager automatiquement ce lien.", "neutral");
    }
  };

  const clearSharedRoute = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("offre");
    url.searchParams.delete("video");
    url.searchParams.delete("page");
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
    setSelectedProduct(null);
    navigate("/messages", { state: context ? { listingId: context.listingId } : undefined });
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

  const handleModeSwitch = async (mode: UserMode) => {
    try {
      await switchMode(mode);
      setActiveMode(mode);
      showToast(`Mode ${userModeLabel(mode)} activé — Wallet et Trust Score conservés.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Le mode n'a pas pu être enregistré.", "neutral");
      throw error;
    }
  };

  const handleProfileClick = () => {
    if (userName) navigate("/profil");
    else setAuthOpen(true);
  };

  const headerNavClass = userName
    ? "text-sm font-semibold text-emerald-950/65 transition hover:text-emerald-950"
    : "text-sm font-semibold text-white/80 transition hover:text-white";
  const headerIconClass = userName
    ? "relative grid h-10 w-10 place-items-center rounded-full text-emerald-950/65 transition hover:bg-emerald-100 hover:text-emerald-950"
    : "relative grid h-10 w-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white";

  if (adminView) {
    const handleAdminExpired = () => {
      void signOutAdmin();
      setAdminView(false);
      setAdminRoles([]);
      setAdminSession(null);
      clearAdminRoute();
      showToast("Session administrateur expirée après 15 minutes d'inactivité. Reconnectez-vous.", "neutral");
    };
    const handleAdminLogout = () => {
      setAdminView(false);
      setAdminRoles([]);
      setAdminSession(null);
      clearAdminRoute();
      showToast("Session admin fermée. Retour au site public.", "neutral");
    };

    return (
      <>
        <BootSplash />
        <ScrollProgress />
        {adminSession && (
          <AdminSessionBar roles={adminRoles} session={adminSession} onExpired={handleAdminExpired} onLogout={handleAdminLogout} />
        )}
        <ModerationPanel onNotify={showToast} />
        <TreasuryPanel onNotify={showToast} />
        <AnalyticsPanel onNotify={showToast} />
        <SupportPanel onNotify={showToast} />
        <AdminDashboard
        products={products}
        videos={educationalVideos}
        verificationRequests={verificationRequests}
        users={adminUsers}
        reports={reports}
        stories={adminStories}
        onBack={handleAdminLogout}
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
        onReviewVerification={async (id, decision, reason) => {
          try {
            if (isSupabaseConfigured) await reviewDoubleScan(id, decision === "approved", reason);
            setVerificationRequests((current) => current.map((request) => request.id === id ? { ...request, status: decision } : request));
            showToast(decision === "approved" ? "Le profil est maintenant certifié (revue humaine journalisée)." : "La demande a été refusée et journalisée.");
          } catch (error) {
            const message = error instanceof Error ? error.message : "Revue impossible.";
            showToast(message.includes("not_authorized") ? "MFA requis : activez la double authentification (AAL2) puis réessayez." : message, "neutral");
            throw error;
          }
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
      </>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f5ed] text-stone-900">
      <BootSplash />
      <ScrollProgress />
      <GlobalSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        products={products}
        videos={educationalVideos}
        onOpenProduct={(product) => { setSearchOpen(false); setSelectedProduct(product); }}
        onOpenVideo={(video) => { setSearchOpen(false); setSelectedVideo(video); }}
        onOpenBusiness={(ownerId) => { setSearchOpen(false); setViewingProfileId(ownerId); }}
      />
      <header className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl transition-shadow duration-300 ${userName ? `border-stone-200 bg-[#faf9f4]/95 text-emerald-950 ${headerElevated ? "shadow-lg shadow-stone-900/10" : "shadow-sm"}` : `border-white/10 bg-emerald-950/90 text-white ${headerElevated ? "shadow-lg shadow-black/40" : ""}`}`}>
        <div className="mx-auto flex h-[68px] max-w-[1600px] items-center justify-between px-4 sm:h-[72px] sm:px-6 lg:px-8 xl:px-12">
          <button type="button" onClick={goHome} aria-label={t("header.homeAria")}>
            <Logo light={!userName} />
          </button>

          <nav className="hidden items-center gap-6 xl:flex 2xl:gap-8" aria-label="Navigation principale">
            <button
              onClick={goHome}
              className={headerNavClass}
            >
              {t("nav.home")}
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
            <button onClick={() => navigate("/opportunites")} className={`${headerNavClass} ${routeLocation.pathname === "/opportunites" ? "underline decoration-lime-400 decoration-2 underline-offset-8" : ""}`}>
              {t("nav.opportunities")}
            </button>
            <button onClick={() => navigate("/savoir-faire")} className={`${headerNavClass} ${routeLocation.pathname === "/savoir-faire" ? "underline decoration-lime-400 decoration-2 underline-offset-8" : ""}`}>
              {t("nav.savoirfaire")}
            </button>
            <button
              onClick={() => setBusinessDirectoryOpen(true)}
              className={headerNavClass}
            >
              {t("nav.businesses")}
            </button>
          </nav>

          <div className="hidden items-center gap-1.5 xl:flex 2xl:gap-2">
            <LanguageToggle tone={userName ? "onLight" : "onDark"} />
            {userName && (
              <button
                type="button"
                onClick={() => navigate("/profil")}
                className={headerIconClass}
                aria-label={t("header.walletAria")}
                title={t("header.walletTitle")}
              >
                <Wallet size={19} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className={headerIconClass}
              aria-label={t("header.searchAria")}
              title={t("header.searchTitle")}
            >
              <Search size={19} />
            </button>
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className={headerIconClass}
              aria-label={t("header.notificationsAria")}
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
              aria-label={t("header.favoritesAria")}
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
              aria-label={t("header.messagesAria")}
            >
              <MessageCircle size={19} />
              {unreadNotifications > 0 && (
                <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>
              )}
            </button>
            {userName && (
              <ModeSwitch currentMode={activeMode} onSwitch={handleModeSwitch} light={Boolean(userName)} />
            )}
            <button
              type="button"
              onClick={handleProfileClick}
              className={`ml-2 flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-bold transition ${userName ? "border-emerald-200 bg-emerald-50 text-emerald-950 hover:bg-emerald-100" : "border-white/25 text-white hover:bg-white hover:text-emerald-950"}`}
            >
              {userName && <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-950 text-[9px] text-lime-300">{userName.slice(0, 2).toUpperCase()}</span>}
              {userName ? userName.split(" ")[0] : t("header.signin")}
            </button>
            <NavLink
              to="/publier"
              className="ml-1 flex items-center gap-2 rounded-full bg-lime-300 px-5 py-2.5 text-sm font-bold text-emerald-950 transition hover:bg-lime-200"
            >
              <Plus size={17} /> {t("header.publish")}
            </NavLink>
          </div>

          <div className="flex items-center gap-1.5 xl:hidden">
            <LanguageToggle tone={userName ? "onLight" : "onDark"} />
            <button
              type="button"
              onClick={() => setMobileMenu((current) => !current)}
              className={`grid h-11 w-11 place-items-center rounded-full ${userName ? "text-emerald-950" : "text-white"}`}
              aria-label={t("header.openMenuAria")}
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
                {userName && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-lime-300/20 bg-emerald-950/40 px-3 py-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-lime-300/90">Ma casquette</span>
                    <ModeSwitch currentMode={activeMode} onSwitch={handleModeSwitch} light={false} />
                  </div>
                )}
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    setFavoritesOnly(false);
                    scrollToMarketplace();
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  {t("mobile.explore")}
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    setFavoritesOnly(true);
                    scrollToMarketplace();
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  {t("mobile.favorites")} ({favorites.length})
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    handleProfileClick();
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  {userName ? t("mobile.profile") : t("mobile.createAccount")}
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    setNotificationsOpen(true);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  {t("mobile.notifications")}
                  {unreadNotifications > 0 && <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px]">{unreadNotifications}</span>}
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    navigate("/opportunites");
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  {t("mobile.opportunities")}
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    navigate("/savoir-faire");
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  {t("mobile.savoirfaire")}
                </button>
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    setBusinessDirectoryOpen(true);
                  }}
                  className="block w-full rounded-xl px-4 py-3 text-left text-sm font-bold hover:bg-white/10"
                >
                  {t("mobile.businesses")}
                </button>
                <div className="flex items-center justify-between gap-3 rounded-xl px-4 py-3">
                  <span className="text-sm font-bold">{t("mobile.language")}</span>
                  <LanguageToggle tone={userName ? "onLight" : "onDark"} />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <Routes>
        <Route path="/" element={<HomePage
          userName={userName}
          userVerified={userVerified}
          query={query}
          onQueryChange={setQuery}
          location={location}
          onLocationChange={setLocation}
          onSearch={() => void runAiSearch()}
          aiSearching={aiSearching}
          filteredProducts={filteredProducts}
          allProducts={products}
          favorites={favorites}
          favoritesOnly={favoritesOnly}
          onToggleFavoritesOnly={() => setFavoritesOnly((current) => !current)}
          onToggleFavorite={toggleFavorite}
          category={category}
          onSelectCategory={(value) => { setCategory(value); setFavoritesOnly(false); }}
          onClearFilters={() => { setQuery(""); setLocation("Toutes les villes"); setCategory("Tous"); setFavoritesOnly(false); setPriceMax(null); }}
          onOpenProduct={setSelectedProduct}
          platformStats={platformStats}
          testimonials={testimonials}
          onPublish={handlePublishClick}
          onVideoPublish={handleVideoPublishClick}
          onOpenMessages={() => openMessages()}
          onOpenBusinessSpace={() => setBusinessSpaceOpen(true)}
          onOpenListingById={openListingById}
          onOpenBusinessProfile={setViewingProfileId}
          onShareBusiness={(ownerId, name) => void shareBusiness(ownerId, name)}
          onRequestAuth={() => setAuthOpen(true)}
        />} />
        <Route path="/verifier" element={<VerifySealPage />} />
        <Route path="/opportunites" element={<OpportunitesPage
          isAuthenticated={Boolean(userName)}
          onRequireAuth={() => setAuthOpen(true)}
          onOpenProfile={setViewingProfileId}
          videos={educationalVideos}
          onOpenVideo={setSelectedVideo}
          onPublishVideo={handleVideoPublishClick}
        />} />
        <Route path="/savoir-faire" element={<SavoirFairePage
          videos={educationalVideos}
          onOpenVideo={setSelectedVideo}
          onPublishVideo={handleVideoPublishClick}
        />} />
        <Route path="/videos" element={<Navigate to="/savoir-faire" replace />} />
        <Route path="/publier" element={<PublierPage
          isAuthenticated={Boolean(userName)}
          onRequireAuth={() => setAuthOpen(true)}
          onPublishListing={handlePublishClick}
          onPublishOpportunity={() => setOpportunityComposerOpen(true)}
          onPublishVideo={handleVideoPublishClick}
          onOpenBusinessSpace={() => setBusinessSpaceOpen(true)}
          onStoryPublished={() => showToast("Votre story est en ligne pour 24 heures.", "success", true)}
        />} />
        <Route path="/messages" element={<MessagesPage
          context={messageContext}
          onSent={() => showToast("Message envoyé.")}
        />} />
        <Route path="/profil" element={<ProfilPage
          userName={userName}
          userVerified={userVerified}
          verificationStatus={verificationStatus}
          orders={orders}
          products={products}
          onRequireAuth={() => setAuthOpen(true)}
          onPublish={() => navigate("/publier")}
          onEditProfile={() => setBusinessSpaceOpen(true)}
          onBoost={(product) => product.databaseId && setBoostTarget({ type: "listing", id: product.databaseId, title: product.title })}
          onRequestVerification={async (note, documentUrl, documentUrl2) => {
            if (!isSupabaseConfigured) return;
            const scan = await submitDoubleScan(note, documentUrl, documentUrl2);
            setVerificationStatus("pending");
            showToast("Double Scan lancé — votre dossier est en revue humaine.");
            return scan;
          }}
          onLogout={async () => {
            if (isSupabaseConfigured) await signOutMember();
            setUserName("");
            setUserVerified(false);
            setVerificationStatus(undefined);
            showToast("Vous êtes déconnecté.", "neutral");
            navigate("/");
          }}
        />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <footer className="bg-[#062f23] pb-28 pt-16 text-white sm:pb-10">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-8 xl:px-12">
          <div className="grid gap-10 border-b border-white/10 pb-12 lg:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <Logo light />
              <p className="mt-5 max-w-md text-sm leading-6 text-white/55">
                {t("footer.tagline")}
              </p>
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-[0.18em] text-lime-300">{t("footer.explore")}</h3>
              <div className="mt-5 space-y-3 text-sm text-white/65">
                <button onClick={scrollToMarketplace} className="block hover:text-white">{t("nav.marketplace")}</button>
                <button onClick={handlePublishClick} className="block hover:text-white">{t("footer.publishOffer")}</button>
                <button onClick={() => setFavoritesOnly(true)} className="block hover:text-white">{t("footer.myFavorites")}</button>
              </div>
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-[0.18em] text-lime-300">{t("footer.trust")}</h3>
              <div className="mt-5 space-y-3 text-sm text-white/65">
                <p>{t("footer.helpCenter")}</p>
                <p>{t("footer.secureTrade")}</p>
                <p>{t("footer.terms")}</p>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-4 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
            <p>{t("footer.rights")}</p>
            <div className="flex flex-col gap-3 sm:items-end">
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">{t("footer.poweredBy")}</span>
                <span className="flex items-center rounded-2xl bg-white px-3 py-1.5 shadow-lg shadow-black/30 ring-1 ring-black/5">
                  <img
                    src={visionTechLogo}
                    alt="VisionTech — Voir plus loin, créer l'avenir"
                    className="h-12 w-auto"
                    loading="lazy"
                  />
                </span>
              </div>
              <p>{t("footer.prototype")}</p>
            </div>
          </div>
        </div>
      </footer>

      {/* Barre de navigation principale — 5 destinations, « Publier » central et proéminent */}
      <nav className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 sm:hidden" aria-label="Navigation principale">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-end rounded-2xl border border-stone-200 bg-white/95 px-1.5 pb-1.5 pt-1.5 shadow-2xl shadow-emerald-950/10 backdrop-blur">
          {([
            { to: "/", label: "Accueil", icon: Home },
            { to: "/opportunites", label: "Opportunités", icon: TrendingUp },
            { to: "/publier", label: "Publier", icon: Plus, primary: true },
            { to: "/savoir-faire", label: "Savoir-Faire", icon: Film },
            { to: "/messages", label: "Messages", icon: MessageCircle },
          ] as { to: string; label: string; icon: LucideIcon; primary?: boolean }[]).map(({ to, label, icon: Icon, primary }) => (
            primary ? (
              <NavLink key={to} to={to} className="group flex flex-col items-center justify-end outline-none" aria-label="Publier">
                <span className="-mt-8 grid h-14 w-14 place-items-center rounded-full bg-lime-300 text-emerald-950 shadow-lg shadow-lime-300/50 ring-4 ring-[#f7f5ed] transition duration-200 group-hover:scale-105 group-active:scale-95">
                  <Plus size={26} strokeWidth={2.6} />
                </span>
                <span className="mt-1 text-[9px] font-black uppercase tracking-wide text-emerald-950">Publier</span>
              </NavLink>
            ) : (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 outline-none transition active:scale-95 ${isActive ? "text-emerald-900" : "text-stone-400 hover:text-stone-600"}`}
              >
                {({ isActive }) => (
                  <>
                    <span className="relative grid h-8 w-12 place-items-center">
                      {isActive && (
                        <motion.span
                          layoutId="bottom-nav-active-pill"
                          transition={{ type: "spring", stiffness: 440, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-emerald-950"
                        />
                      )}
                      <Icon size={19} strokeWidth={isActive ? 2.4 : 2} className={`relative transition-colors duration-200 ${isActive ? "text-lime-300" : ""}`} />
                      {to === "/messages" && unreadNotifications > 0 && (
                        <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[8px] font-black text-white ring-2 ring-[#faf9f4]">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>
                      )}
                    </span>
                    <span className="text-[8.5px] font-black uppercase leading-none tracking-wide min-[380px]:text-[9px]">{label}</span>
                  </>
                )}
              </NavLink>
            )
          ))}
        </div>
      </nav>

      {!aiOpen && (
        <motion.button
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setAiOpen(true)}
          className="fixed bottom-24 right-4 z-[60] flex items-center gap-2 rounded-full bg-lime-300 px-4 py-3.5 text-sm font-black text-emerald-950 shadow-xl shadow-lime-400/25 sm:bottom-6 sm:right-6"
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
                  showToast(`Commande créée — réglez ${selectedProduct.seller} par Mobile Money.`, "success", true);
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
                showToast(`Demande envoyée à ${selectedProduct.seller}.`, "success", true);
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
              let listingPublished = false;
              if (isSupabaseConfigured) {
                try {
              let galleryUrls: string[] | undefined;
                  if (product.uploadFiles && product.uploadFiles.length) {
                    galleryUrls = [];
                    for (const photoFile of product.uploadFiles.slice(0, 8)) {
                      galleryUrls.push(await uploadPublicImage("listings", photoFile));
                    }
                    imageUrl = galleryUrls[0] ?? imageUrl;
                  } else if (product.uploadFile) {
                    imageUrl = await uploadPublicImage("listings", product.uploadFile);
                  }
                  const created = await createDatabaseListing({
                    title: product.title,
                    category: product.category,
                    price: product.price,
                    city: product.location,
                    description: product.description,
                    availability: product.availability,
                    imageUrl,
                    imageUrls: galleryUrls,
                  });
                  databaseId = created.id;
                  listingPublished = created.isPublished;
                  savedInDatabase = true;
                } catch (error) {
                  showToast(error instanceof Error ? error.message : "L'offre n'a pas pu être enregistrée dans Supabase.", "neutral");
                }
              }
              setProducts((current) => [{ ...product, databaseId, status: savedInDatabase ? (listingPublished ? "Publié" : "En attente") : product.status, image: imageUrl, photos: product.photos && product.photos.length ? product.photos : imageUrl ? [imageUrl] : undefined, uploadFiles: undefined, uploadFile: undefined }, ...current]);
              setPublishOpen(false);
              setCategory("Tous");
              setFavoritesOnly(false);
              if (!isSupabaseConfigured || savedInDatabase) showToast(savedInDatabase ? (listingPublished ? "Votre offre est publiée et visible par tous. L'administration peut la masquer si elle est hors sujet." : "Votre offre est envoyée à l'administration — elle sera visible dès validation.") : "Votre offre est publiée en mode démonstration.", "success", true);
              scrollToMarketplace();
            }}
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
                let fileToUpload = video.uploadFile;
                const sealCode = isVideoFile(fileToUpload) ? generateSealCode() : undefined;
                if (isVideoFile(fileToUpload)) {
                  showToast("Incrustation de l'insigne Économia…", "neutral");
                  const branded = await burnInEconomiaWatermark(fileToUpload, { sealCode });
                  if (branded.burnedIn) fileToUpload = branded.file;
                  else showToast("Insigne gravé impossible (durée > 3 min ?) — l'insigne restera affiché à l'écran.", "neutral");
                }
                const uploaded = await uploadVideoFile(fileToUpload);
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
                if (sealCode) void registerWatermarkSeal({ code: sealCode, kind: "educational_video", title: video.title, mediaUrl: uploaded.publicUrl }).catch(() => undefined);
              }
              setEducationalVideos((current) => [{ ...video, databaseId, videoUrl, uploadFile: undefined }, ...current]);
                setVideoPublishOpen(false);
              showToast(savedInDatabase ? "Vidéo enregistrée et envoyée à la modération." : "Vidéo ajoutée en mode démonstration.", "success", true);
              navigate("/savoir-faire");
            }}
          />
        )}
        {selectedVideo && (
          <VideoPlayerModal
            video={selectedVideo}
            related={educationalVideos.filter((entry) => entry.id !== selectedVideo.id && entry.status !== "Masqué").sort((a, b) => (a.category === selectedVideo.category ? -1 : 0) - (b.category === selectedVideo.category ? -1 : 0)).slice(0, 8)}
            onOpenRelated={(next) => setSelectedVideo(next)}
            onClose={() => { setSelectedVideo(null); clearSharedRoute(); }}
            onShare={() => void sharePublication("video", selectedVideo.databaseId || String(selectedVideo.id), selectedVideo.title, selectedVideo.status === "En attente")}
            onBoost={userName && selectedVideo.databaseId && selectedVideo.creator === userName ? () => setBoostTarget({ type: "educational_video", id: selectedVideo.databaseId as string, title: selectedVideo.title }) : undefined}
          />
        )}
        {notificationsOpen && (
          <NotificationsModal
            onClose={() => setNotificationsOpen(false)}
            onChanged={() => setUnreadNotifications(0)}
          />
        )}
        {adminAccessOpen && (
          <AdminAccessModal
            onClose={() => { setAdminAccessOpen(false); clearAdminRoute(); }}
            onSuccess={async (roles, session) => {
              setAdminRoles(roles);
              setAdminSession(session);
              if (isSupabaseConfigured) {
                const [databaseListings, databaseVideos, databaseVerificationRequests] = await Promise.all([
                  fetchAdminListings(),
                  fetchAdminEducationalVideos(),
                  fetchVerificationRequests(),
                ]);
                void fetchAdminStories().then(setAdminStories).catch(() => setAdminStories([]));
                const listingStatus = (status?: string): Product["status"] => status === "published" ? "Publié" : status === "hidden" ? "Masqué" : "En attente";
                const videoStatus = (status?: string): EducationalVideo["status"] => status === "published" ? "Publié" : status === "hidden" ? "Masqué" : "En attente";
                setProducts(databaseListings.map((listing, index) => ({
                  id: 50000 + index, databaseId: listing.id, title: listing.title,
                  category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
                  price: listing.price, unit: listing.priceUnit, location: listing.city, seller: listing.seller,
                  rating: listing.rating, reviews: listing.reviews, image: listing.image || initialProducts[index % initialProducts.length].image, photos: listing.photos,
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
        {boostTarget && (
          <BoostModal
            targetType={boostTarget.type}
            targetId={boostTarget.id}
            targetTitle={boostTarget.title}
            onClose={() => setBoostTarget(null)}
            onBoosted={() => showToast("Votre boost est actif — l'offre est qualifiée Sponsorisé.", "success", true)}
          />
        )}
        {opportunityComposerOpen && (
          <OpportunityComposer
            onClose={() => setOpportunityComposerOpen(false)}
            onCreated={() => {
              setOpportunityComposerOpen(false);
              showToast("Votre opportunité est en ligne. La communauté peut désormais la voir.", "success", true);
            }}
          />
        )}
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
            onClose={() => { setViewingProfileId(null); clearSharedRoute(); }}
            onEditPage={() => { setViewingProfileId(null); clearSharedRoute(); setBusinessSpaceOpen(true); }}
            onOpenListing={(listingId) => {
              setViewingProfileId(null);
              const alreadyLoaded = products.find((item) => item.databaseId === listingId);
              if (alreadyLoaded) { setSelectedProduct(alreadyLoaded); return; }
              void fetchPublicListingById(listingId).then((listing) => {
                if (!listing) return;
                const product: Product = {
                  id: Date.now(), databaseId: listing.id, title: listing.title,
                  category: allowedCategories.includes(listing.category as Category) ? listing.category as Category : "Services",
                  price: listing.price, unit: listing.priceUnit, location: listing.city, seller: listing.seller,
                  sellerId: listing.sellerId, rating: listing.rating, reviews: listing.reviews,
                  image: listing.image || initialProducts[0].image, photos: listing.photos, verified: listing.verified,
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
