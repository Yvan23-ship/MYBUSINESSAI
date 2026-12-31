import { useEffect, useState } from "react";
import { Ban, ChevronDown, Gavel, LoaderCircle, Minus, Plus, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase";

interface AdminProfileRow {
  id: string;
  display_name: string | null;
  role: string | null;
  city: string | null;
  is_suspended: boolean;
  score: number | null;
  manual_adjustment: number;
}

const trustColor = (score: number | null) =>
  score === null ? "text-stone-400" : score < 40 ? "text-rose-400" : score < 75 ? "text-emerald-300" : "text-yellow-300";

const DELTAS = [-20, -10, -5, 5, 10, 20];

export function ModerationPanel({ onNotify }: { onNotify?: (message: string, tone?: "success" | "neutral") => void }) {
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AdminProfileRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<AdminProfileRow | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const notify = (message: string, tone: "success" | "neutral" = "success") => onNotify?.(message, tone);

  useEffect(() => {
    if (!supabase) return;
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const handle = window.setTimeout(async () => {
      const { data: profiles, error } = await supabase!
        .from("profiles")
        .select("id, display_name, role, city, is_suspended")
        .ilike("display_name", `%${q}%`)
        .limit(8);
      if (error || !profiles) {
        setResults([]);
        setSearching(false);
        return;
      }
      const ids = profiles.map((p) => p.id);
      const { data: scores } = await supabase!
        .from("trust_scores")
        .select("profile_id, score, manual_adjustment")
        .in("profile_id", ids);
      const byId = new Map((scores ?? []).map((s) => [s.profile_id as string, s]));
      setResults(
        profiles.map((p) => {
          const s = byId.get(p.id);
          return {
            ...p,
            score: s ? Number(s.score) : null,
            manual_adjustment: s ? Number(s.manual_adjustment ?? 0) : 0,
          } as AdminProfileRow;
        }),
      );
      setSearching(false);
    }, 250);
    return () => window.clearTimeout(handle);
  }, [query]);

  const reasonOk = reason.trim().length >= 10;

  const refreshSelected = (score: number | null, adjustmentDelta: number, isSuspended: boolean | null) => {
    setSelected((current) =>
      current
        ? {
            ...current,
            score: score ?? current.score,
            manual_adjustment: current.manual_adjustment + adjustmentDelta,
            is_suspended: isSuspended ?? current.is_suspended,
          }
        : current,
    );
    setResults((current) =>
      current.map((row) =>
        row.id === selected?.id
          ? {
              ...row,
              score: score ?? row.score,
              manual_adjustment: row.manual_adjustment + adjustmentDelta,
              is_suspended: isSuspended ?? row.is_suspended,
            }
          : row,
      ),
    );
  };

  const applyDelta = async (delta: number) => {
    if (!supabase || !selected || !reasonOk || busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("admin_adjust_trust_score", {
        p_user_id: selected.id,
        p_delta: delta,
        p_reason: reason.trim(),
      });
      if (error) throw error;
      const next = Number((data as { score?: number } | null)?.score ?? 0);
      refreshSelected(next, delta, null);
      setReason("");
      notify(`Trust Score ${delta >= 0 ? "+" : ""}${delta} appliqué. Nouveau score : ${next}.`);
    } catch (rpcError) {
      notify(rpcError instanceof Error ? rpcError.message : "Ajustement refusé.", "neutral");
    } finally {
      setBusy(false);
    }
  };

  const toggleSuspension = async () => {
    if (!supabase || !selected || !reasonOk || busy) return;
    const suspend = !selected.is_suspended;
    if (suspend && !window.confirm(`Suspendre « ${selected.display_name ?? selected.id} » ? Le compte ne pourra plus se connecter ni interagir.`)) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("admin_set_profile_suspension", {
        p_user_id: selected.id,
        p_suspend: suspend,
        p_reason: reason.trim(),
      });
      if (error) throw error;
      refreshSelected(null, 0, suspend);
      setReason("");
      notify(suspend ? "Profil suspendu. Le compte ne peut plus interagir." : "Profil restauré.");
    } catch (rpcError) {
      notify(rpcError instanceof Error ? rpcError.message : "Action refusée.", "neutral");
    } finally {
      setBusy(false);
    }
  };

  const scoreLabel = selected?.score === null ? "—" : String(selected?.score ?? 50);

  return (
    <section className="border-b border-lime-300/15 bg-emerald-950/95 px-4 pb-4 pt-4 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <button onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-lime-300/20 bg-emerald-900/40 px-4 py-3 text-left transition hover:bg-emerald-900/60" aria-expanded={open}>
          <span className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-lime-300 text-emerald-950"><Gavel size={18} /></span>
            <span>
              <span className="block text-sm font-black uppercase tracking-wide text-lime-300">Casquette Modération</span>
              <span className="block text-[11px] text-lime-100/60">Ajuster le Trust Score · Suspendre / restaurer un profil — justification obligatoire, tout est journalisé</span>
            </span>
          </span>
          <ChevronDown size={18} className={`text-lime-300 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>

        {open && (
          <div className="mt-3 grid gap-3 lg:grid-cols-[1.1fr_1.6fr]">
            <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
              <label className="flex items-center gap-2 rounded-lg border border-lime-300/20 bg-emerald-900/40 px-3 py-2 focus-within:border-lime-300/50">
                <Search size={15} className="text-lime-300/70" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Chercher un profil (nom…)" className="w-full bg-transparent text-sm text-lime-100 outline-none placeholder:text-lime-100/30" aria-label="Rechercher un profil" />
                {searching && <LoaderCircle size={14} className="animate-spin text-lime-300" />}
              </label>
              <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
                {results.map((row) => (
                  <li key={row.id}>
                    <button onClick={() => { setSelected(row); setReason(""); }} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${selected?.id === row.id ? "bg-lime-300/10 ring-1 ring-lime-300/40" : "hover:bg-emerald-900/50"}`}>
                      <span>
                        <span className="block font-semibold text-lime-100">{row.display_name ?? "Profil sans nom"}{row.is_suspended && <span className="ml-2 rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-rose-300">Suspendu</span>}</span>
                        <span className="block text-[10px] uppercase tracking-wide text-lime-100/40">{row.role ?? "membre"}{row.city ? ` · ${row.city}` : ""}</span>
                      </span>
                      <span className={`font-display text-lg font-black tabular-nums ${trustColor(row.score)}`}>{row.score ?? 50}</span>
                    </button>
                  </li>
                ))}
                {query.trim().length >= 2 && !searching && results.length === 0 && <li className="px-3 py-2 text-xs text-lime-100/40">Aucun profil trouvé.</li>}
              </ul>
            </div>

            <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-4">
              {selected ? (
                <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
                  <div className="grid place-items-center rounded-2xl border border-lime-300/15 bg-emerald-900/40 p-4 text-center sm:w-40">
                    <span className="text-[10px] font-black uppercase tracking-widest text-lime-300/70">Trust Score</span>
                    <span className={`mt-1 font-display text-5xl font-black tabular-nums leading-none ${trustColor(selected.score)}`}>{scoreLabel}</span>
                    {selected.manual_adjustment !== 0 && <span className="mt-1 text-[10px] font-bold text-lime-100/50">Ajustement manuel : {selected.manual_adjustment >= 0 ? "+" : ""}{selected.manual_adjustment}</span>}
                    {selected.is_suspended && <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-black uppercase text-rose-300"><Ban size={11} /> Suspendu</span>}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-lime-100">{selected.display_name ?? "Profil sans nom"}</p>
                    <p className="text-[10px] uppercase tracking-wide text-lime-100/40">{selected.role ?? "membre"}{selected.city ? ` · ${selected.city}` : ""}</p>
                    <label className="mt-3 block text-[11px] font-bold uppercase tracking-wide text-lime-300/80">Justification (10 caractères minimum — visible dans le journal)</label>
                    <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2} placeholder="Ex : 3 annulations consécutives signalées + fausse preuve de dépôt…" className="mt-1.5 w-full resize-none rounded-lg border border-lime-300/20 bg-emerald-900/40 p-2 text-sm text-lime-100 outline-none placeholder:text-lime-100/25 focus:border-lime-300/50" />
                    <div className="mt-1 flex items-center justify-between text-[10px] text-lime-100/40"><span>{reason.trim().length}/10 min</span><span>{reasonOk ? "✓ OK" : ""}</span></div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {DELTAS.map((delta) => (
                        <button key={delta} disabled={!reasonOk || busy} onClick={() => void applyDelta(delta)} className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-black tabular-nums transition disabled:opacity-30 ${delta > 0 ? "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25" : "bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"}`}>
                          {delta > 0 ? <Plus size={12} /> : <Minus size={12} />}{Math.abs(delta)}
                        </button>
                      ))}
                      <button disabled={!reasonOk || busy} onClick={() => void toggleSuspension()} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-black uppercase tracking-wide transition disabled:opacity-30 ${selected.is_suspended ? "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25" : "bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"}`}>
                        {selected.is_suspended ? <RotateCcw size={12} /> : <Ban size={12} />}{selected.is_suspended ? "Restaurer" : "Suspendre"}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="grid h-full place-items-center py-10 text-center text-xs leading-5 text-lime-100/35"><span><ShieldCheck size={28} className="mx-auto mb-2 text-lime-300/40" />Sélectionne un profil à gauche.<br />Ajustements et suspensions exigent une justification ≥ 10 caractères<br />et apparaissent dans le journal chaîné.</span></p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
