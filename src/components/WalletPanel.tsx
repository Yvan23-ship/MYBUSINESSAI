import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { isSupabaseConfigured } from "../lib/database";
import { fetchWallet, depositToWallet, withdrawFromWallet, walletTransactionLabel, type WalletState, type WalletTransaction } from "../lib/orders";
import { formatPrice } from "../lib/marketplace";

export function WalletPanel() {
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
