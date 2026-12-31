import { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, LoaderCircle, Smartphone } from "lucide-react";
import { ModalShell } from "./ModalShell";
import { fetchPlatformSettings, createManualPayment, claimManualPayment, type ManualPayment } from "../lib/orders";
import { formatPrice } from "../lib/marketplace";

export function ManualPaymentModal({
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
