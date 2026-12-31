import { useEffect, useRef, useState } from "react";
import { Command, X, Film, ChevronRight, Store, Users, UserCheck, Flag, ShieldCheck, BadgeCheck } from "lucide-react";
import type { Product } from "../lib/marketplace";
import type { EducationalVideo } from "./EducationalVideos";
import type { VerificationRequest } from "../lib/database";

// Cible de navigation dans l'espace admin après une sélection.
export type AdminSearchTarget = "products" | "videos" | "users" | "verification" | "reports";

// Recherche accent-indifférente, commune aux champs des sections admin.
const normalize = (value: string) =>
  value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Formes minimales structurelles : évite d'importer les types locaux d'App.tsx.
type UserHit = { id: number; name: string; role: string; location: string; verified: boolean; status: string };
type ReportHit = { id: number; productTitle: string; reason: string; status: string };

// Palette de commande de l'espace administrateur (Ctrl/Cmd + K) :
// sauts instantanés vers les annonces, vidéos, utilisateurs, certifications et signalements.
export function AdminSearch({
  open,
  onClose,
  products,
  videos,
  users,
  verificationRequests,
  reports,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  products: Product[];
  videos: EducationalVideo[];
  users: UserHit[];
  verificationRequests: VerificationRequest[];
  reports: ReportHit[];
  onNavigate: (target: AdminSearchTarget) => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const needle = normalize(query.trim());
  const matches = (...fields: (string | null | undefined)[]) =>
    fields.some((field) => field && normalize(field).includes(needle));

  const productHits = needle ? products.filter((product) => matches(product.title, product.category, product.location, product.seller, product.status ?? "")).slice(0, 4) : [];
  const videoHits = needle ? videos.filter((video) => matches(video.title, video.creator, video.category, video.status ?? "")).slice(0, 4) : [];
  const userHits = needle ? users.filter((user) => matches(user.name, user.role, user.location, user.status)).slice(0, 4) : [];
  const verificationHits = needle ? verificationRequests.filter((request) => matches(request.displayName, request.role, request.city, request.note)).slice(0, 4) : [];
  const reportHits = needle ? reports.filter((report) => matches(report.productTitle, report.reason, report.status)).slice(0, 4) : [];
  const total = productHits.length + videoHits.length + userHits.length + verificationHits.length + reportHits.length;

  const statusPill = (status: string | undefined) => {
    const value = status ?? "Publié";
    const tone = value === "Publié" ? "bg-emerald-50 text-emerald-700" : value === "En attente" ? "bg-amber-50 text-amber-700" : "bg-stone-100 text-stone-500";
    return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide ${tone}`}>{value}</span>;
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-emerald-950/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label="Recherche dans l'espace d'administration"
    >
      <div className="mt-[8vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl shadow-emerald-950/30 ring-1 ring-black/5">
        <div className="flex items-center gap-3 border-b border-stone-200 px-5 py-4">
          <ShieldCheck size={20} className="shrink-0 text-emerald-800" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Chercher une annonce, une vidéo, un membre, une certification…"
            aria-label="Recherche dans l'administration"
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
              <p className="mt-4 text-sm font-bold text-stone-700">Pilotez la plateforme au clavier</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-6 text-stone-500">Annonces, vidéos, utilisateurs, certifications et signalements — sautez directement vers la section concernée.</p>
            </div>
          ) : total === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-bold text-stone-700">Aucun résultat pour « {query.trim()} »</p>
              <p className="mt-1 text-xs text-stone-500">Essayez un nom, une ville, un rôle ou un motif de signalement.</p>
            </div>
          ) : (
            <>
              {productHits.length > 0 && (
                <section aria-label="Annonces">
                  <p className="px-3 pb-1.5 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Annonces</p>
                  {productHits.map((product) => (
                    <button key={product.id} onClick={() => onNavigate("products")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-50">
                      <Store size={16} className="shrink-0 text-stone-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-stone-900">{product.title}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-stone-500">{product.seller} · {product.location}</span>
                      </span>
                      {statusPill(product.status)}
                      <ChevronRight size={16} className="shrink-0 text-stone-300" />
                    </button>
                  ))}
                </section>
              )}
              {videoHits.length > 0 && (
                <section aria-label="Vidéos" className="mt-1">
                  <p className="px-3 pb-1.5 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Vidéos Savoir-Faire</p>
                  {videoHits.map((video) => (
                    <button key={video.id} onClick={() => onNavigate("videos")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-50">
                      <Film size={16} className="shrink-0 text-stone-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-stone-900">{video.title}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-stone-500">{video.creator} · {video.category}</span>
                      </span>
                      {statusPill(video.status)}
                      <ChevronRight size={16} className="shrink-0 text-stone-300" />
                    </button>
                  ))}
                </section>
              )}
              {userHits.length > 0 && (
                <section aria-label="Utilisateurs" className="mt-1">
                  <p className="px-3 pb-1.5 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Utilisateurs</p>
                  {userHits.map((user) => (
                    <button key={user.id} onClick={() => onNavigate("users")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-50">
                      <Users size={16} className="shrink-0 text-stone-400" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-stone-900">{user.name}</span>
                          {user.verified && <BadgeCheck size={14} className="shrink-0 text-emerald-700" />}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-stone-500">{user.role} · {user.location}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide ${user.status === "Actif" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{user.status}</span>
                    </button>
                  ))}
                </section>
              )}
              {verificationHits.length > 0 && (
                <section aria-label="Certifications" className="mt-1">
                  <p className="px-3 pb-1.5 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Certifications</p>
                  {verificationHits.map((request) => (
                    <button key={request.id} onClick={() => onNavigate("verification")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-50">
                      <UserCheck size={16} className="shrink-0 text-stone-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-stone-900">{request.displayName}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-stone-500">{request.role}{request.city ? ` · ${request.city}` : ""}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide ${request.status === "pending" ? "bg-amber-50 text-amber-700" : request.status === "approved" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{request.status}</span>
                    </button>
                  ))}
                </section>
              )}
              {reportHits.length > 0 && (
                <section aria-label="Signalements" className="mt-1">
                  <p className="px-3 pb-1.5 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Signalements</p>
                  {reportHits.map((report) => (
                    <button key={report.id} onClick={() => onNavigate("reports")} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-stone-50">
                      <Flag size={16} className="shrink-0 text-stone-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-stone-900">{report.productTitle}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-stone-500">{report.reason}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wide ${report.status === "Ouvert" ? "bg-rose-50 text-rose-700" : "bg-stone-100 text-stone-500"}`}>{report.status}</span>
                    </button>
                  ))}
                </section>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-stone-100 px-5 py-2.5 text-[10px] font-semibold text-stone-400">
          <span>Recherche instantanée dans le pilotage</span>
          <span className="hidden items-center gap-1.5 sm:flex"><kbd className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5">Ctrl</kbd>+<kbd className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5">K</kbd> rouvrir</span>
        </div>
      </div>
    </div>
  );
}
