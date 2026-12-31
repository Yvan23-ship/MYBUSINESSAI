import { useState } from "react";
import {
  Flag,
  Sparkles,
  CheckCircle2,
  XCircle,
  LoaderCircle,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { triageReportWithAi, type ModerationTriage } from "../lib/ai";

// Signalement tel que renvoyé par le RPC admin_support_reports (migration Double Scan / support casquette).
export interface ModerationReport {
  id: string;
  reason: string;
  details: string | null;
  status: string; // open | reviewing | resolved | dismissed
  reporter_name: string;
  target_label: string;
  created_at: string;
  reviewed_at: string | null;
}

const statusMeta: Record<string, { label: string; cls: string }> = {
  open: { label: "Ouvert", cls: "bg-rose-50 text-rose-700" },
  reviewing: { label: "En examen", cls: "bg-amber-50 text-amber-700" },
  resolved: { label: "Résolu", cls: "bg-emerald-50 text-emerald-700" },
  dismissed: { label: "Classé sans suite", cls: "bg-stone-100 text-stone-500" },
};

const severityMeta: Record<ModerationTriage["severity"], { label: string; cls: string }> = {
  low: { label: "Faible", cls: "bg-stone-100 text-stone-600" },
  medium: { label: "Moyenne", cls: "bg-amber-100 text-amber-800" },
  high: { label: "Élevée", cls: "bg-rose-100 text-rose-800" },
};

const actionLabel: Record<ModerationTriage["suggested_action"], string> = {
  none: "Aucune action",
  monitor: "Surveiller",
  hide: "Masquer le contenu",
  delete: "Supprimer le contenu",
};

export function ModerationReportsPanel({
  reports,
  loading,
  onRefresh,
  onNotify,
}: {
  reports: ModerationReport[];
  loading: boolean;
  onRefresh: () => void | Promise<void>;
  onNotify?: (message: string, tone?: "success" | "neutral") => void;
}) {
  const notify = (message: string, tone: "success" | "neutral" = "success") => onNotify?.(message, tone);
  const [triages, setTriages] = useState<Record<string, ModerationTriage>>({});
  const [triageBusy, setTriageBusy] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState<{ id: string; action: "resolved" | "dismissed" } | null>(null);
  const [note, setNote] = useState("");

  const openCount = reports.filter((report) => report.status === "open").length;
  const noteOk = note.trim().length >= 10;

  const runTriage = async (report: ModerationReport) => {
    if (triageBusy) return;
    setTriageBusy(report.id);
    try {
      const triage = await triageReportWithAi({
        reason: report.reason,
        details: report.details,
        targetLabel: report.target_label,
      });
      setTriages((current) => ({ ...current, [report.id]: triage }));
    } catch (error) {
      notify(error instanceof Error ? error.message : "Analyse IA impossible.", "neutral");
    } finally {
      setTriageBusy(null);
    }
  };

  const decide = async (report: ModerationReport, next: "reviewing" | "resolved" | "dismissed") => {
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
      setClosing(null);
      notify(next === "reviewing" ? "Signalement pris en charge." : next === "resolved" ? "Signalement résolu — journalisé." : "Signalement classé sans suite — journalisé.");
      await onRefresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Action refusée.", "neutral");
    } finally {
      setBusy(false);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch {
      return iso;
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-700">Confiance et sécurité</p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-emerald-950 sm:text-4xl">Signalements</h1>
          <p className="mt-2 max-w-xl text-sm text-stone-500">
            {openCount > 0 ? `${openCount} signalement${openCount > 1 ? "s" : ""} ouvert${openCount > 1 ? "s" : ""}.` : "Aucun signalement ouvert."}{" "}
            La Modération IA propose un avis — la décision finale vous appartient toujours.
          </p>
        </div>
        <button onClick={() => void onRefresh()} disabled={loading} className="min-h-11 rounded-xl border border-stone-200 bg-white px-4 text-xs font-black text-stone-600 transition hover:bg-stone-50 disabled:opacity-50">Actualiser</button>
      </div>

      <div className="mt-6 space-y-4">
        {loading && <div className="rounded-2xl border border-stone-200 bg-white py-16 text-center text-sm text-stone-500">Chargement des signalements…</div>}
        {!loading && reports.length === 0 && (
          <div className="rounded-2xl border border-stone-200 bg-white py-16 text-center text-sm text-stone-500">Aucun signalement pour le moment.</div>
        )}
        {!loading && reports.map((report) => {
          const meta = statusMeta[report.status] ?? statusMeta.open;
          const triage = triages[report.id];
          const isOpen = report.status === "open" || report.status === "reviewing";
          return (
            <div key={report.id} className={`rounded-2xl border bg-white p-5 sm:p-6 ${report.status === "open" ? "border-rose-200" : "border-stone-200"}`}>
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${report.status === "open" ? "bg-rose-50 text-rose-700" : "bg-stone-100 text-stone-400"}`}><Flag size={19} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="min-w-0 font-bold">{report.target_label || "Contenu signalé"}</h3>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${meta.cls}`}>{meta.label}</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-stone-600">{report.reason}</p>
                  {report.details && <p className="mt-1 text-xs leading-5 text-stone-500">{report.details}</p>}
                  <p className="mt-1 text-xs text-stone-400">Signalé par {report.reporter_name || "membre"} · {formatDate(report.created_at)}</p>

                  {/* Avis Modération IA — jamais appliqué automatiquement */}
                  {triage ? (
                    <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/60 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Sparkles size={14} className="text-violet-700" />
                        <span className="text-[10px] font-black uppercase tracking-[0.18em] text-violet-700">Avis Modération IA</span>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${severityMeta[triage.severity].cls}`}>Gravité {severityMeta[triage.severity].label}</span>
                        <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-stone-500">{triage.category}</span>
                        <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-stone-500">{Math.round(triage.confidence * 100)}% confiance</span>
                      </div>
                      {triage.summary && <p className="mt-2 text-sm font-medium text-stone-700">{triage.summary}</p>}
                      <p className="mt-1 text-xs leading-5 text-stone-600">{triage.explanation}</p>
                      <p className="mt-2 text-[11px] font-black text-violet-800">Action suggérée : {actionLabel[triage.suggested_action]} — décision finale humaine.</p>
                    </div>
                  ) : (
                    <button onClick={() => void runTriage(report)} disabled={triageBusy === report.id} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 text-xs font-black text-violet-800 transition hover:bg-violet-100 disabled:opacity-50">
                      {triageBusy === report.id ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />}
                      {triageBusy === report.id ? "Analyse en cours…" : "Analyse IA du signalement"}
                    </button>
                  )}

                  {isOpen && closing?.id === report.id && (
                    <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-4">
                      <label className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-500" htmlFor={`note-${report.id}`}>Motif de la décision (obligatoire, 10 caractères minimum)</label>
                      <textarea id={`note-${report.id}`} value={note} onChange={(event) => setNote(event.target.value)} rows={2} className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-700" placeholder="Ex. : contenu manifestement frauduleux après examen des photos…" />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button onClick={() => void decide(report, closing.action)} disabled={busy || !noteOk} className="min-h-10 rounded-xl bg-emerald-950 px-4 text-xs font-black text-white disabled:opacity-50">Confirmer</button>
                        <button onClick={() => { setClosing(null); setNote(""); }} disabled={busy} className="min-h-10 rounded-xl border border-stone-200 bg-white px-4 text-xs font-black text-stone-600">Annuler</button>
                      </div>
                    </div>
                  )}
                </div>

                {isOpen && closing?.id !== report.id && (
                  <div className="grid shrink-0 grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:w-auto sm:grid-cols-1 lg:grid-cols-2">
                    {report.status === "open" && <button onClick={() => void decide(report, "reviewing")} disabled={busy} className="min-h-11 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-black text-amber-800 disabled:opacity-50">Prendre en charge</button>}
                    <button onClick={() => { setClosing({ id: report.id, action: "resolved" }); setNote(""); }} disabled={busy} className="min-h-11 rounded-xl bg-emerald-950 px-4 py-2 text-xs font-black text-white disabled:opacity-50"><span className="inline-flex items-center gap-1.5"><CheckCircle2 size={14} />Marquer résolu</span></button>
                    <button onClick={() => { setClosing({ id: report.id, action: "dismissed" }); setNote(""); }} disabled={busy} className="min-h-11 rounded-xl bg-stone-100 px-4 py-2 text-xs font-black text-stone-600 disabled:opacity-50"><span className="inline-flex items-center gap-1.5"><XCircle size={14} />Classer sans suite</span></button>
                  </div>
                )}
                {!isOpen && (
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-stone-400"><ShieldCheck size={14} />Décision journalisée</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-6 flex items-start gap-2 text-[11px] leading-5 text-stone-400">
        <AlertTriangle size={13} className="mt-0.5 shrink-0" />
        La Modération IA fournit un avis automatisé pour aider au tri. Aucune sanction, suppression ou masquage n'est appliqué sans une décision explicite d'un membre de l'équipe, journalisée.
      </p>
    </div>
  );
}
