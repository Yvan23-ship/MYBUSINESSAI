import { useEffect, useState } from "react";
import { Check, CheckCircle2, LoaderCircle, Star, Smartphone } from "lucide-react";
import LeafletMap from "./LeafletMap";
import { resolveCityCoordinates } from "../lib/geo";
import { isSupabaseConfigured } from "../lib/database";
import {
  fetchMyOrders,
  fetchManualPayments,
  confirmDelivery,
  confirmManualPayment,
  openDispute,
  revealDeliveryCode,
  submitReview,
  submitShipment,
  type DatabaseOrder,
  type ManualPayment,
  escrowStatusLabel,
} from "../lib/orders";
import { formatPrice } from "../lib/marketplace";
import { ManualPaymentModal } from "./ManualPaymentModal";

export function EscrowBadge({ status }: { status: string }) {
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
export function DeliveryTrackingMap({ order }: { order: DatabaseOrder }) {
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
export function RealOrdersPanel({ role, onCountChange }: { role: "buyer" | "seller"; onCountChange?: (count: number) => void }) {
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
