import { useEffect, useState } from "react";
import { CheckCircle2, Database, Eye, EyeOff, LoaderCircle, Rocket, ShieldCheck, Sparkles } from "lucide-react";
import { adminSetAutoPublishListings, fetchAutoPublishListings } from "../lib/settings";

/**
 * « Publication directe » — l'administrateur décide si les annonces créées sont
 * visibles IMMÉDIATEMENT par tous, ou restent en attente de validation.
 * La modération a posteriori reste entière : masquer / supprimer depuis l'onglet
 * « Annonces » (ou directement en base : listings.status = 'hidden', ou DELETE).
 */
export function PlatformSettingsPanel({ onNotify }: { onNotify?: (message: string, tone?: "success" | "neutral") => void }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAutoPublishListings().then(setEnabled).catch(() => { setEnabled(false); setError("Lecture du réglage impossible."); });
  }, []);

  const toggle = async () => {
    if (enabled === null || busy) return;
    const next = !enabled;
    setBusy(true);
    setError("");
    try {
      await adminSetAutoPublishListings(next);
      setEnabled(next);
      onNotify?.(
        next
          ? "Publication directe ACTIVÉE : les nouvelles annonces sont visibles immédiatement."
          : "Publication directe DÉSACTIVÉE : les annonces attendent votre validation.",
        "success",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bascule impossible.");
    } finally {
      setBusy(false);
    }
  };

  const stateLabel = enabled === null ? "…" : enabled ? "Activée" : "Désactivée";

  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Réglages</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Publication directe</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
        Décidez comment les annonces (produits & services) arrivent sur le marché. Vous pouvez changer d'avis à tout moment — l'effet est immédiat pour les publications suivantes.
      </p>

      {/* Carte principale : le bouton de bascule */}
      <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-black text-emerald-950"><Rocket size={16} className="text-emerald-700" /> Visibilité immédiate des nouvelles annonces</p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-stone-600">
              <strong>Activée</strong> : chaque annonce publiée apparaît <em>tout de suite</em> dans le fil, sans attendre votre validation. La modération se fait après coup (masquer / supprimer).<br />
              <strong>Désactivée</strong> : chaque annonce reste <em>En attente</em> jusqu'à votre validation dans l'onglet « Annonces ».
            </p>
            <p className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-stone-400"><ShieldCheck size={12} /> Ce réglage est réservé aux administrateurs et chaque bascule est journalisée (admin_audit_log).</p>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-3">
            <span className={`rounded-full px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.16em] ${enabled ? "bg-lime-200 text-emerald-900" : "bg-stone-100 text-stone-500"}`}>{stateLabel}</span>
            <button
              onClick={() => void toggle()}
              disabled={busy || enabled === null}
              role="switch"
              aria-checked={enabled ?? false}
              aria-label="Activer ou désactiver la publication directe"
              className={`relative h-14 w-28 rounded-full border-2 transition-colors duration-300 disabled:opacity-50 ${enabled ? "border-emerald-700 bg-emerald-600" : "border-stone-300 bg-stone-200"}`}
            >
              <span className={`absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-md transition-all duration-300 ${enabled ? "left-[calc(100%-2.75rem)]" : "left-1.5"}`}>
                {busy ? <LoaderCircle size={18} className="animate-spin text-emerald-800" /> : enabled ? <Eye size={18} className="text-emerald-800" /> : <EyeOff size={18} className="text-stone-400" />}
              </span>
            </button>
          </div>
        </div>
        {error && <p className="mt-4 text-xs font-bold text-rose-700">{error}</p>}
      </div>

      {/* Ce que ça ne change pas */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-emerald-800"><Sparkles size={13} /> Déjà public sans attendre</p>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-stone-600">
            <li className="flex items-start gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" /> Vidéos « Savoir-Faire » (publiées dès l'envoi)</li>
            <li className="flex items-start gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" /> Stories (24 h, liées à une offre ou une page)</li>
            <li className="flex items-start gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" /> Publications des pages entreprises</li>
            <li className="flex items-start gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" /> Opportunités (onglet Opportunités)</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-emerald-800"><Database size={13} /> Masquer / supprimer après coup</p>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-stone-600">
            <li>Depuis l'onglet <strong>« Annonces »</strong> : boutons <em>Masquer</em> / <em>Supprimer</em> sur chaque offre (écrit dans la base).</li>
            <li>Directement en base (Supabase → Table Editor / SQL) : <code className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px]">update listings set status = 'hidden' where id = '…'</code> ou <code className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px]">delete from listings where id = '…'</code></li>
            <li>Une annonce masquée disparaît du fil public mais reste dans la base, restaurable en repassant le statut à « published ».</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
