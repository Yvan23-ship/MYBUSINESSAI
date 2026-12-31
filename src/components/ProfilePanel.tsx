import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { CheckCircle2, LoaderCircle, LogOut, PackageCheck, Settings, ShieldCheck, ShoppingCart, Star, Store, UploadCloud, XCircle, Zap } from "lucide-react";
import { ModalShell } from "./ModalShell";
import { WalletPanel } from "./WalletPanel";
import { RealOrdersPanel } from "./OrdersPanels";
import { AnimatedCounter } from "./AnimatedCounter";
import { fetchBusinessStats, uploadVerificationDocument, type BusinessStats, type DoubleScanResult } from "../lib/database";
import { formatPrice, type Order, type Product } from "../lib/marketplace";

export function ProfilePanel({
  variant = "modal",
  userName,
  userVerified,
  verificationStatus,
  orders,
  products,
  onClose,
  onPublish,
  onRequestVerification,
  onLogout,
  onEditProfile,
  onBoost,
}: {
  variant?: "modal" | "page";
  userName: string;
  userVerified: boolean;
  verificationStatus?: "pending" | "approved" | "rejected";
  orders: Order[];
  products: Product[];
  onClose: () => void;
  onPublish: () => void;
  onRequestVerification: (note: string, documentUrl?: string, documentUrl2?: string) => Promise<DoubleScanResult | void> | DoubleScanResult | void;
  onLogout: () => Promise<void> | void;
  onEditProfile?: () => void;
  /** Boost sponsorisé d'une offre (ouvre la modale Pub Économia) */
  onBoost?: (product: Product) => void;
}) {
  const [tab, setTab] = useState<"activity" | "orders" | "offers">("activity");
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [verificationNote, setVerificationNote] = useState("");
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verificationError, setVerificationError] = useState("");
  const [docIdentity, setDocIdentity] = useState<File | null>(null);
  const [docActivity, setDocActivity] = useState<File | null>(null);
  const [scanResult, setScanResult] = useState<DoubleScanResult | null>(null);
  const [buyerOrdersCount, setBuyerOrdersCount] = useState(0);
  const [sellerOrdersCount, setSellerOrdersCount] = useState(0);
  // Statistiques vendeur réelles (offres, ventes en escrow libéré, avis) — chargées depuis Supabase.
  const [sellerStats, setSellerStats] = useState<BusinessStats | null>(null);
  const [sellerStatsError, setSellerStatsError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetchBusinessStats()
      .then((stats) => { if (!cancelled) setSellerStats(stats); })
      .catch(() => { if (!cancelled) setSellerStatsError(true); });
    return () => { cancelled = true; };
  }, []);
  const realOrdersCount = buyerOrdersCount + sellerOrdersCount;
  const ownProducts = products.filter((product) => product.seller === "Votre boutique" || (userName && product.seller === userName && product.databaseId));
  const profileStats: { label: string; value: string | number; icon: LucideIcon }[] = [
    { label: "Offres publiées", value: ownProducts.length, icon: Store },
    { label: "Demandes en cours", value: orders.filter((order) => order.status !== "Terminée").length, icon: ShoppingCart },
    { label: "Commandes suivies", value: realOrdersCount, icon: PackageCheck },
  ];

  const content = (
    <>
      <div className="min-h-0 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-6 min-[380px]:pt-10 sm:min-h-[600px] sm:p-10">
        <div className="flex flex-col gap-5 pr-10 sm:flex-row sm:items-center">
          <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-emerald-950 font-display text-2xl text-lime-300">
            {userName.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Espace membre</p>
            <h2 className="mt-1 truncate font-display text-3xl font-semibold text-emerald-950">{userName}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-500">
              Profil membre Économia
              {userVerified && <ShieldCheck size={16} className="text-emerald-700" />}
            </p>
          </div>
          {onEditProfile && (
            <button onClick={onEditProfile} className="flex w-fit items-center gap-2 rounded-full border border-stone-200 px-4 py-2.5 text-xs font-bold text-stone-600 transition hover:border-emerald-400 hover:text-emerald-800">
              <Settings size={15} /> Modifier ma page
            </button>
          )}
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
                  setScanResult(null);
                  const identityPath = docIdentity ? await uploadVerificationDocument(docIdentity) : undefined;
                  const activityPath = docActivity ? await uploadVerificationDocument(docActivity) : undefined;
                  const result = await onRequestVerification(verificationNote, identityPath, activityPath);
                  if (result) setScanResult(result); else setVerificationOpen(false);
                } catch (error) {
                  setVerificationError(error instanceof Error ? error.message : "Demande impossible.");
                } finally {
                  setVerificationLoading(false);
                }
              }}
              className="mt-5 border-t border-stone-200 pt-4"
            >
              <label className="block text-xs font-bold text-stone-600">Présentez votre activité et les éléments qui permettent de la vérifier<textarea value={verificationNote} onChange={(event) => setVerificationNote(event.target.value)} required minLength={10} rows={3} placeholder="Nom de l'activité, localisation, existence légale ou présence physique..." className="mt-2 w-full resize-none rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-normal outline-none focus:border-emerald-700" /></label>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="group flex cursor-pointer flex-col gap-1.5 rounded-xl border border-dashed border-stone-300 bg-white p-4 text-left transition hover:border-emerald-600">
                  <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-stone-500"><UploadCloud size={13} /> Pièce d'identité</span>
                  <span className="text-xs text-stone-500">CNI, passeport ou carte de séjour (image ou PDF, ≤ 8 Mo)</span>
                  <span className="mt-1 truncate text-[11px] font-bold text-emerald-800">{docIdentity ? docIdentity.name : "Aucun fichier choisi"}</span>
                  <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(event) => setDocIdentity(event.target.files?.[0] ?? null)} />
                </label>
                <label className="group flex cursor-pointer flex-col gap-1.5 rounded-xl border border-dashed border-stone-300 bg-white p-4 text-left transition hover:border-emerald-600">
                  <span className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-stone-500"><UploadCloud size={13} /> Justificatif d'activité</span>
                  <span className="text-xs text-stone-500">Registre de commerce, patente, facture énergie ou photo de la boutique</span>
                  <span className="mt-1 truncate text-[11px] font-bold text-emerald-800">{docActivity ? docActivity.name : "Aucun fichier choisi"}</span>
                  <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(event) => setDocActivity(event.target.files?.[0] ?? null)} />
                </label>
              </div>
              <p className="mt-3 text-[11px] leading-5 text-stone-500">Double Scan : une première vérification automatique analyse vos documents et votre page entreprise, puis un humain (Modération) valide. Vos pièces restent privées.</p>
              {verificationError && <p className="mt-2 text-xs font-bold text-rose-700">{verificationError}</p>}
              <button disabled={verificationLoading} className="mt-3 flex min-h-11 items-center gap-2 rounded-xl bg-emerald-950 px-5 text-xs font-black text-white disabled:opacity-50">{verificationLoading && <LoaderCircle size={15} className="animate-spin" />} {verificationLoading ? "Analyse en cours…" : "Lancer le Double Scan"}</button>
            </form>
          )}
          {scanResult && (
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-emerald-800">Scan 1 — Analyse automatique</p>
                <span className={`rounded-full px-3 py-1 text-[11px] font-black ${scanResult.verdict === "pass" ? "bg-emerald-100 text-emerald-800" : scanResult.verdict === "review" ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800"}`}>
                  {scanResult.verdict === "pass" ? "Feu vert" : scanResult.verdict === "review" ? "À vérifier par un humain" : "Dossier insuffisant"} · {scanResult.score}/100
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100"><div className={`h-full rounded-full ${scanResult.verdict === "pass" ? "bg-emerald-600" : scanResult.verdict === "review" ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${scanResult.score}%` }} /></div>
              <ul className="mt-3 grid gap-1.5 text-xs text-stone-600 sm:grid-cols-2">
                {scanResult.reasons.map((reason, index) => (
                  <li key={index} className="flex items-start gap-1.5">
                    {reason.ok ? <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-700" /> : <XCircle size={13} className="mt-0.5 shrink-0 text-stone-400" />}
                    <span>{reason.label}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-stone-100 pt-3 text-[11px] leading-5 text-stone-500"><span className="font-black text-stone-700">Scan 2 — Validation humaine.</span> Votre dossier (score IA + pièces) est transmis à la Modération. Personne d'autre ne peut vous certifier — le badge n'est accordé qu'après revue manuelle journalisée.</p>
            </div>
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
          {/* Performance vendeur — données réelles issues d'escrow et d'avis, jamais de chiffres inventés. */}
          <div className="mt-6 rounded-2xl bg-emerald-950 p-5 text-white sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-lime-300">Vos performances vendeur</p>
              <span className="rounded-full bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] text-white/50">Données réelles</span>
            </div>
            {sellerStatsError ? (
              <p className="mt-4 text-xs leading-5 text-white/60">Statistiques vendeur indisponibles pour le moment. Elles réapparaîtront dès que la connexion sera rétablie.</p>
            ) : sellerStats === null ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-white/5" />)}
              </div>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "Offres actives", value: <AnimatedCounter value={sellerStats.activeListings} /> },
                    { label: "Ventes libérées", value: <AnimatedCounter value={sellerStats.completedOrders} /> },
                    { label: "Commandes en attente", value: <AnimatedCounter value={sellerStats.pendingOrders} /> },
                    { label: "Note moyenne", value: sellerStats.reviewsCount > 0 ? sellerStats.averageRating.toFixed(1) : "—" },
                  ].map(({ label, value }) => (
                    <div key={label} className="rounded-xl bg-white/5 p-4">
                      <p className="font-display text-2xl text-lime-300">{value}</p>
                      <p className="mt-2 text-[10px] font-bold uppercase leading-4 tracking-wide text-white/55">{label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-col justify-between gap-3 border-t border-white/10 pt-4 min-[480px]:flex-row min-[480px]:items-center">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/60">
                    <Star size={13} className="text-lime-300" />
                    {sellerStats.reviewsCount > 0 ? `${sellerStats.reviewsCount} avis reçu${sellerStats.reviewsCount > 1 ? "s" : ""}` : "Pas encore d'avis"}
                  </p>
                  <p className="text-[11px] font-semibold text-white/60">
                    CA encaissé (escrow libéré) · <span className="font-display text-base text-lime-300">{formatPrice(sellerStats.totalRevenue)}</span>
                  </p>
                </div>
              </>
            )}
          </div>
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
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-bold text-amber-700">{product.status || "Publié"}</p>
                        {onBoost && product.databaseId && (
                          <button onClick={() => onBoost(product)} className="flex items-center gap-1.5 rounded-full bg-emerald-950 px-3 py-1.5 text-[10px] font-black text-lime-300 transition hover:bg-emerald-800"><Zap size={11} /> Booster</button>
                        )}
                      </div>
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
    </>
  );

  if (variant === "page") {
    return (
      <div className="overflow-hidden rounded-[1.5rem] border border-stone-200 bg-[#faf9f4] shadow-xl">
        {content}
      </div>
    );
  }

  return (
    <ModalShell onClose={onClose} label="Mon espace Économia" wide>
      {content}
    </ModalShell>
  );
}
