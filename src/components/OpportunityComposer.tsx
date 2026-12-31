import { useState, type FormEvent } from "react";
import { LoaderCircle, X } from "lucide-react";
import { createOpportunity, opportunityTypes, type OpportunityType } from "../lib/opportunities";

// Formulaire de création d'une opportunité économique (partagé par
// /opportunites et /publier). Insertion directe en base via RLS.
export function OpportunityComposer({
  initialType = "commercial",
  onClose,
  onCreated,
}: {
  initialType?: OpportunityType;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [type, setType] = useState<OpportunityType>(initialType);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("");
  const [budget, setBudget] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const types = opportunityTypes.filter((item) => item.value !== "all");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await createOpportunity({
        type,
        title,
        description,
        city: city.trim() || undefined,
        budgetAmount: budget.trim() ? Number(budget) : null,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publication impossible pour le moment.");
    } finally {
      setSubmitting(false);
    }
  };

  const field =
    "w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-700";

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Publier une opportunité">
      <form
        onSubmit={(event) => void submit(event)}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[1.5rem] bg-[#faf9f4] p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">Communauté Économia</p>
            <h3 className="mt-1 font-display text-2xl font-semibold text-emerald-950">Publier une opportunité</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="grid h-10 w-10 place-items-center rounded-full bg-stone-100 text-stone-500">
            <X size={19} />
          </button>
        </div>

        <label className="mt-5 block text-xs font-bold text-stone-600">Type d'opportunité
          <select value={type} onChange={(event) => setType(event.target.value as OpportunityType)} className={`${field} mt-1.5 appearance-none`}>
            {types.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>

        <label className="mt-4 block text-xs font-bold text-stone-600">Titre
          <input required minLength={4} maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ex : Recherche 10 ha de maïs à financer à Obala" className={`${field} mt-1.5`} />
        </label>

        <label className="mt-4 block text-xs font-bold text-stone-600">Description
          <textarea required minLength={10} maxLength={1200} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Contexte, conditions, ce que vous cherchez ou proposez, délais…" className={`${field} mt-1.5 resize-none`} />
        </label>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-stone-600">Ville
            <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Ex : Douala" maxLength={80} className={`${field} mt-1.5`} />
          </label>
          <label className="text-xs font-bold text-stone-600">Montant indicatif (FCFA)
            <input value={budget} onChange={(event) => setBudget(event.target.value)} type="number" min={0} inputMode="numeric" placeholder="Ex : 1500000" className={`${field} mt-1.5`} />
          </label>
        </div>

        {error && <p className="mt-3 rounded-xl bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700">{error}</p>}

        <button disabled={submitting} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 text-sm font-black text-white transition hover:bg-emerald-800 disabled:opacity-50">
          {submitting && <LoaderCircle size={17} className="animate-spin" />} Publier l'opportunité
        </button>
        <p className="mt-3 text-center text-[10px] font-semibold uppercase tracking-wide text-stone-400">Publication immédiate · modération a posteriori par l'administration</p>
      </form>
    </div>
  );
}
