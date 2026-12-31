import { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flag,
  Headset,
  Inbox,
  LoaderCircle,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { AnimatedCounter } from "./AnimatedCounter";

interface SupportOverview {
  open: number;
  reviewing: number;
  resolved_30d: number;
  dismissed_30d: number;
  total: number;
  avg_resolution_hours: number;
}

interface SupportReport {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  reporter_name: string;
  target_label: string;
  created_at: string;
  reviewed_at: string | null;
}

type Filter = "all" | "open" | "reviewing" | "closed";

const statusStyle: Record<string, string> = {
  open: "bg-rose-500/15 text-rose-300",
  reviewing: "bg-yellow-400/10 text-yellow-300",
  resolved: "bg-emerald-500/15 text-emerald-300",
  dismissed: "bg-stone-500/15 text-stone-400",
};

export function SupportPanel({ onNotify }: { onNotify?: (message: string, tone?: "success" | "neutral") => void }) {
  const [open, setOpen] = useState(true);
  const [overview, setOverview] = useState<SupportOverview | null>(null);
  const [reports, setReports] = useState<SupportReport[]>([]);
  const [filter, setFilter] = useState<Filter>("open");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const notify = (message: string, tone: "success" | "neutral" = "success") => onNotify?.(message, tone);

  const load = useCallback(async (status: Filter) => {
    if (!supabase) return;
    setLoading(true);
    try {
      const rpcStatus = status === "all" || status === "closed" ? null : status;
      const [overviewRes, reportsRes] = await Promise.all([
        supabase.rpc("admin_support_overview"),
        supabase.rpc("admin_support_reports", { p_status: rpcStatus, p_limit: 40 }),
      ]);
      if (overviewRes.error) throw overviewRes.error;
      setOverview(overviewRes.data as SupportOverview);
      const rows = (reportsRes.data as SupportReport[] | null) ?? [];
      setReports(status === "closed" ? rows.filter((row) => row.status === "resolved" || row.status === "dismissed") : rows);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Support indisponible (rôle support requis).", "neutral");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const noteOk = note.trim().length >= 10;

  const decide = async (report: SupportReport, next: "reviewing" | "resolved" | "dismissed") => {
    if (!supabase || busy) return;
    if (next !== "reviewing" && !noteOk) {
      notify("Motif obligatoire (10 caractères minimum) pour clôturer.", "neutral");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.rpc("admin_support_report_update", {
        p_report_id: report.id,
        p_status: next,
        p_note: next === "reviewing" ? null : note.trim(),
      });
      if (error) throw error;
      setNote("");
      notify(next === "reviewing" ? "Signalement pris en charge." : next === "resolved" ? "Signalement résolu — journalisé." : "Signalement classé sans suite — journalisé.");
      await load(filter);
    } catch (rpcError) {
      notify(rpcError instanceof Error ? rpcError.message : "Action refusée.", "neutral");
    } finally {
      setBusy(false);
    }
  };

  const visible = reports;

  return (
    <section className="border-b border-lime-300/15 bg-emerald-950/95 px-4 pb-4 pt-4 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <button onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-lime-300/20 bg-emerald-900/40 px-4 py-3 text-left transition hover:bg-emerald-900/60" aria-expanded={open}>
          <span className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-lime-300 text-emerald-950"><Headset size={18} /></span>
            <span>
              <span className="block text-sm font-black uppercase tracking-wide text-lime-300">Casquette Support</span>
              <span className="block text-[11px] text-lime-100/60">Signalements : prise en charge, résolution — aucune écriture Wallet / Trust / comptes</span>
            </span>
          </span>
          <ChevronDown size={18} className={`text-lime-300 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>

        {open && (
          <div className="mt-3 space-y-3">
            {/* KPIs */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-rose-400/20 bg-emerald-950 p-3">
                <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-rose-300/80"><Flag size={11} /> Ouverts</span>
                <span className="mt-1 block font-display text-2xl font-black tabular-nums text-rose-300"><AnimatedCounter value={overview?.open ?? 0} /></span>
              </div>
              <div className="rounded-xl border border-yellow-400/20 bg-emerald-950 p-3">
                <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-yellow-300/80"><Clock size={11} /> En examen</span>
                <span className="mt-1 block font-display text-2xl font-black tabular-nums text-yellow-300"><AnimatedCounter value={overview?.reviewing ?? 0} /></span>
              </div>
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-950 p-3">
                <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-emerald-300/80"><CheckCircle2 size={11} /> Résolus 30 j</span>
                <span className="mt-1 block font-display text-2xl font-black tabular-nums text-emerald-300"><AnimatedCounter value={overview?.resolved_30d ?? 0} /></span>
              </div>
              <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-lime-300/70"><ShieldCheck size={11} /> Clôture moyenne</span>
                <span className="mt-1 block font-display text-2xl font-black tabular-nums text-lime-100">{Number(overview?.avg_resolution_hours ?? 0).toFixed(1)} <span className="text-sm text-lime-100/40">h</span></span>
              </div>
            </div>

            <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1 rounded-lg bg-emerald-900/50 p-1">
                  {([["open", "Ouverts"], ["reviewing", "En examen"], ["closed", "Clôturés"], ["all", "Tous"]] as Array<[Filter, string]>).map(([key, label]) => (
                    <button key={key} onClick={() => setFilter(key)} className={`rounded-md px-3 py-1.5 text-[10px] font-black uppercase tracking-wide transition ${filter === key ? "bg-lime-300 text-emerald-950" : "text-lime-100/60 hover:text-lime-100"}`}>{label}</button>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-lime-100/35"><BellRing size={11} /> Les décisions sont journalisées</span>
              </div>

              <label className="mt-3 block text-[10px] font-bold uppercase tracking-wide text-lime-300/80">Motif de clôture (10 caractères min — requis pour Résoudre/Classer)</label>
              <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={1} placeholder="Ex : annonce supprimée, vendeur prévenu, échanges prouvant l'usage détourné…" className="mt-1 w-full resize-none rounded-lg border border-lime-300/20 bg-emerald-900/40 p-2 text-xs text-lime-100 outline-none placeholder:text-lime-100/25 focus:border-lime-300/50" />

              {loading ? (
                <p className="grid place-items-center py-8 text-xs text-lime-100/40"><LoaderCircle className="mb-2 animate-spin text-lime-300" size={20} />Chargement des signalements…</p>
              ) : visible.length === 0 ? (
                <p className="grid place-items-center gap-2 py-8 text-center text-xs text-lime-100/40"><Inbox size={22} className="text-lime-300/40" />Aucun signalement {filter === "open" ? "ouvert" : filter === "reviewing" ? "en examen" : ""}.<br /><span className="text-[10px] text-lime-100/30">C'est bon signe : la communauté se régule.</span></p>
              ) : (
                <ul className="mt-2 divide-y divide-lime-300/8">
                  {visible.map((report) => (
                    <li key={report.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase ${statusStyle[report.status] ?? "bg-stone-500/10 text-stone-400"}`}>{report.status}</span>
                          <span className="text-[12px] font-bold text-lime-100">{report.reason}</span>
                        </span>
                        <span className="mt-1 block truncate text-[11px] text-lime-100/70">Cible : {report.target_label} · par {report.reporter_name}</span>
                        {report.details && <span className="mt-0.5 block text-[10px] leading-4 text-lime-100/45">{report.details}</span>}
                        <span className="mt-1 block text-[9px] uppercase tracking-wide text-lime-100/30">{new Date(report.created_at).toLocaleString("fr-FR")}</span>
                      </span>
                      <span className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {report.status === "open" && (
                          <button disabled={busy} onClick={() => void decide(report, "reviewing")} className="rounded-lg bg-yellow-400/10 px-2.5 py-2 text-[10px] font-black uppercase text-yellow-300 transition hover:bg-yellow-400/20 disabled:opacity-30">Prendre en charge</button>
                        )}
                        {(report.status === "open" || report.status === "reviewing") && (
                          <>
                            <button disabled={busy || !noteOk} onClick={() => void decide(report, "resolved")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-2 text-[10px] font-black uppercase text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-30"><CheckCircle2 size={11} /> Résoudre</button>
                            <button disabled={busy || !noteOk} onClick={() => void decide(report, "dismissed")} className="inline-flex items-center gap-1 rounded-lg bg-stone-500/15 px-2.5 py-2 text-[10px] font-black uppercase text-stone-400 transition hover:bg-stone-500/25 disabled:opacity-30"><XCircle size={11} /> Classer</button>
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
