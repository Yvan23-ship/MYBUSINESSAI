import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, LoaderCircle, ShieldCheck, Wallet, X, Zap } from "lucide-react";
import { fetchWallet, type WalletState } from "../lib/orders";
import { BOOST_PACKAGES, boostSponsoredTarget, type BoostPackageId, type BoostTargetType } from "../lib/sponsored";
import { formatPrice } from "../lib/marketplace";

/**
 * « Pub Économia » — booster votre annonce ou votre vidéo.
 * Fonds SIMULÉS (portefeuille Ecocash) débités côté serveur par l'edge
 * function wallet : propriété vérifiée, remboursement automatique en cas
 * d'échec du placement, journal d'audit. Aucune fausse promesse affichée.
 */
export function BoostModal({
  targetType,
  targetId,
  targetTitle,
  onClose,
  onBoosted,
}: {
  targetType: BoostTargetType;
  targetId: string;
  targetTitle: string;
  onClose: () => void;
  onBoosted?: (balance: number) => void;
}) {
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [pkg, setPkg] = useState<BoostPackageId>("boost_72h");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ endsAt: string; balance: number } | null>(null);

  useEffect(() => {
    fetchWallet().then((result) => result && setWallet(result.wallet)).catch(() => undefined);
  }, []);

  const chosen = BOOST_PACKAGES.find((item) => item.id === pkg) ?? BOOST_PACKAGES[1];
  const insufficient = wallet ? wallet.balance < chosen.amount : false;

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await boostSponsoredTarget({ targetType, targetId, pkg });
      setDone({ endsAt: result.endsAt, balance: result.balance });
      onBoosted?.(result.balance);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le boost a échoué.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Booster — Pub Économia">
      <button className="absolute inset-0 bg-emerald-950/70 backdrop-blur-sm" onClick={onClose} aria-label="Fermer" />
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        className="relative w-full max-w-md overflow-hidden rounded-[1.5rem] bg-white shadow-2xl"
      >
        {/* En-tête */}
        <div className="relative bg-emerald-950 p-5 text-white">
          <button onClick={onClose} aria-label="Fermer" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20"><X size={18} /></button>
          <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.22em] text-lime-300"><Zap size={13} /> Pub Économia</p>
          <h2 className="mt-2 font-display text-2xl font-semibold leading-tight">Mettez votre offre sous les projecteurs</h2>
          <p className="mt-1 line-clamp-1 text-xs text-white/60">{targetTitle}</p>
        </div>

        {done ? (
          <div className="p-6 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-lime-100 text-emerald-700"><CheckCircle2 size={34} /></span>
            <h3 className="mt-4 font-display text-2xl font-semibold text-emerald-950">Boost lancé</h3>
            <p className="mt-2 text-sm leading-6 text-stone-600">Votre {targetType === "listing" ? "annonce" : "vidéo"} est qualifiée <strong className="text-emerald-800">Sponsorisé</strong> jusqu'au <strong>{new Date(done.endsAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}</strong> à <strong>{new Date(done.endsAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</strong>. Elle sera mise en avant sur l'accueil et dans les fils.</p>
            <div className="mt-5 flex items-center justify-between rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm">
              <span className="flex items-center gap-2 font-bold text-stone-600"><Wallet size={16} /> Nouveau solde</span>
              <span className="font-display text-lg font-semibold text-emerald-950">{formatPrice(done.balance)}</span>
            </div>
            <button onClick={onClose} className="mt-5 min-h-12 w-full rounded-xl bg-emerald-950 text-sm font-black text-white transition hover:bg-emerald-800">Parfait</button>
          </div>
        ) : (
          <div className="p-5">
            {/* Solde actuel */}
            <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3">
              <span className="flex items-center gap-2 text-xs font-bold text-stone-600"><Wallet size={16} /> Portefeuille Ecocash</span>
              <span className="text-sm font-black text-emerald-950">{wallet ? formatPrice(wallet.balance) : "…"}</span>
            </div>

            {/* Forfaits */}
            <div className="mt-4 space-y-2" role="radiogroup" aria-label="Durée du boost">
              {BOOST_PACKAGES.map((item) => {
                const selected = item.id === pkg;
                const tooExpensive = wallet ? wallet.balance < item.amount : false;
                return (
                  <button
                    key={item.id}
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPkg(item.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 p-3 text-left transition ${selected ? "border-emerald-700 bg-emerald-50" : "border-stone-200 hover:border-stone-300"}`}
                  >
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-emerald-950">{item.label}</span>
                        {item.tag && <span className="rounded-full bg-lime-200 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-emerald-900">{item.tag}</span>}
                        {tooExpensive && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-rose-700">Solde insuffisant</span>}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-stone-500">{item.detail}</span>
                    </span>
                    <span className="shrink-0 font-display text-lg font-semibold text-emerald-950">{formatPrice(item.amount)}</span>
                  </button>
                );
              })}
            </div>

            {error && <p className="mt-3 text-xs font-bold text-rose-700">{error}</p>}

            <button
              disabled={busy || insufficient || !wallet}
              onClick={() => void submit()}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 text-sm font-black text-white transition hover:bg-emerald-800 disabled:opacity-40"
            >
              {busy ? <LoaderCircle size={17} className="animate-spin" /> : <Zap size={17} className="text-lime-300" />}
              {insufficient ? `Il manque ${wallet ? formatPrice(chosen.amount - wallet.balance) : ""} sur votre portefeuille` : `Booster · ${formatPrice(chosen.amount)}`}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[10px] leading-4 text-stone-400"><ShieldCheck size={11} className="shrink-0" /> Simulation — aucun vrai paiement Mobile Money n'est effectué. Le débit est journalisé (« boost ») et visible par votre trésorerie.</p>
          </div>
        )}
      </motion.div>
    </div>
  );
}
