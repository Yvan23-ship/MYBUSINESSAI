import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  ChevronDown,
  Download,
  FlaskConical,
  Landmark,
  LoaderCircle,
  ShieldCheck,
  Smartphone,
  XCircle,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { logAdminAction } from "../lib/adminSecurity";
import { AnimatedCounter } from "./AnimatedCounter";

interface TreasuryOverview {
  currency: string;
  wallets_count: number;
  wallets_total: number;
  tx_count: number;
  deposits_total: number;
  order_payments_total: number;
  recon_delta: number;
  simulated_tx_count: number;
  simulated_tx_total: number;
  escrow_count: number;
  escrow_total: number;
  escrow_escrowed_count: number;
  escrow_escrowed_total: number;
  escrow_shipped_count: number;
  escrow_shipped_total: number;
  escrow_simulated_count: number;
  escrow_simulated_total: number;
  stuck_72h_count: number;
  oldest_open_escrow_hours: number;
  momo_awaiting: number;
  momo_claimed: number;
  momo_seller_confirmed: number;
  momo_rejected: number;
  momo_pending_amount: number;
}

interface LedgerRow {
  kind: string;
  ref: string;
  counterparty: string;
  amount: number;
  currency: string;
  is_simulated: boolean;
  created_at: string;
}

interface EscrowRow {
  transaction_ref: string;
  order_number: string;
  amount: number;
  currency: string;
  status: string;
  is_simulated: boolean;
  age_hours: number;
  created_at: string;
}

interface MomoRow {
  id: string;
  reference: string;
  method: string;
  amount: number;
  status: string;
  sender_name: string | null;
  created_at: string;
}

type Tab = "flux" | "escrows" | "momo";

const fmt = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Math.round(n));

const ageBadge = (hours: number) =>
  hours < 72 ? "bg-emerald-500/10 text-emerald-300" : hours < 168 ? "bg-yellow-500/10 text-yellow-300" : "bg-rose-500/15 text-rose-300";

export function TreasuryPanel({ onNotify }: { onNotify?: (message: string, tone?: "success" | "neutral") => void }) {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<Tab>("flux");
  const [overview, setOverview] = useState<TreasuryOverview | null>(null);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [escrows, setEscrows] = useState<EscrowRow[]>([]);
  const [momo, setMomo] = useState<MomoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");

  const notify = (message: string, tone: "success" | "neutral" = "success") => onNotify?.(message, tone);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [overviewRes, ledgerRes, escrowsRes, momoRes] = await Promise.all([
        supabase.rpc("admin_treasury_overview"),
        supabase.rpc("admin_treasury_ledger", { p_limit: 60 }),
        supabase.rpc("admin_treasury_escrows", { p_limit: 60 }),
        supabase
          .from("manual_payments")
          .select("id, reference, method, amount, status, sender_name, created_at")
          .in("status", ["awaiting_payment", "claimed_paid", "seller_confirmed", "rejected"])
          .order("created_at", { ascending: false })
          .limit(40),
      ]);
      if (overviewRes.error) throw overviewRes.error;
      setOverview(overviewRes.data as TreasuryOverview);
      setLedger((ledgerRes.data as LedgerRow[] | null) ?? []);
      setEscrows((escrowsRes.data as EscrowRow[] | null) ?? []);
      setMomo((momoRes.data as MomoRow[] | null) ?? []);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Trésorerie indisponible (rôle treasury requis).", "neutral");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Santé de la trésorerie (0-100), calculée sur les données réelles du RPC.
  const health = useMemo(() => {
    if (!overview) return null;
    const delta = Math.abs(Number(overview.recon_delta) || 0);
    const reconPts = delta === 0 ? 40 : delta < 1000 ? 20 : 0;
    const stuckPts = Math.max(0, 25 - 5 * Number(overview.stuck_72h_count || 0));
    const momoPts = overview.momo_claimed + overview.momo_seller_confirmed === 0 ? 15 : 0;
    const allSimulated = overview.simulated_tx_count >= overview.tx_count && overview.tx_count > 0 && overview.escrow_simulated_count >= overview.escrow_count;
    const realPts = overview.tx_count === 0 ? 10 : allSimulated ? 0 : overview.simulated_tx_count === 0 ? 20 : 10;
    const score = reconPts + stuckPts + momoPts + realPts;
    const label = score >= 80 ? "Excellente" : score >= 60 ? "Vigilance" : "Critique";
    const tone = score >= 80 ? "text-emerald-300" : score >= 60 ? "text-yellow-300" : "text-rose-400";
    return { score, label, tone };
  }, [overview]);

  const radar = useMemo(() => {
    if (!overview) return [] as Array<{ level: "ok" | "warn" | "crit"; text: string }>;
    const items: Array<{ level: "ok" | "warn" | "crit"; text: string }> = [];
    const delta = Number(overview.recon_delta) || 0;
    items.push(
      delta === 0
        ? { level: "ok", text: "Ledger ↔ soldes wallets parfaitement alignés (Δ 0 XAF)." }
        : { level: "crit", text: `Écart de réconciliation de ${fmt(delta)} XAF entre le journal et les soldes wallets.` },
    );
    if (Number(overview.stuck_72h_count) === 0) {
      items.push({ level: "ok", text: "Aucun escrow dormant depuis plus de 72 h." });
    } else {
      items.push({
        level: "crit",
        text: `${overview.stuck_72h_count} escrow(s) ouvert(s) depuis plus de 72 h (le plus ancien : ${Math.round(Number(overview.oldest_open_escrow_hours) || 0)} h). À résoudre ou à solder.`,
      });
    }
    if (overview.momo_claimed + overview.momo_seller_confirmed > 0) {
      items.push({
        level: "warn",
        text: `${overview.momo_claimed + overview.momo_seller_confirmed} paiement(s) MoMo déclarés/confirmés attendent votre supervision (${fmt(Number(overview.momo_pending_amount) || 0)} XAF).`,
      });
    } else {
      items.push({ level: "ok", text: "Aucun paiement MoMo en attente de supervision." });
    }
    const allSimulated = overview.tx_count > 0 && overview.simulated_tx_count >= overview.tx_count && overview.escrow_simulated_count >= overview.escrow_count;
    items.push(
      allSimulated
        ? { level: "warn", text: "100 % des flux sont SIMULÉS (pré-financement, is_simulated = true). Aucun argent réel ne transite encore." }
        : { level: "ok", text: `Flux réels détectés : ${overview.tx_count - overview.simulated_tx_count} transaction(s) réelle(s) sur ${overview.tx_count}.` },
    );
    return items;
  }, [overview]);

  const exportCsv = async () => {
    if (ledger.length === 0) {
      notify("Rien à exporter.", "neutral");
      return;
    }
    const header = "date;type;reference;contrepartie;montant;devise;simule";
    const lines = ledger.map((row) =>
      [row.created_at, row.kind, row.ref, row.counterparty, String(row.amount).replace(".", ","), row.currency, row.is_simulated ? "oui" : "non"]
        .map((cell) => `"${String(cell).split('"').join('""')}"`)
        .join(";"),
    );
    const blob = new Blob([`﻿${[header, ...lines].join("\r\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `economia-tresorerie-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    await logAdminAction("treasury_export", "treasury", undefined, { rows: ledger.length, tab });
    notify(`${ledger.length} ligne(s) exportées — export journalisé.`);
  };

  const decideMomo = async (row: MomoRow, approve: boolean) => {
    if (!supabase || busy) return;
    const trimmed = reason.trim();
    if (!approve && trimmed.length < 10) {
      notify("Motif obligatoire (10 caractères minimum) pour rejeter.", "neutral");
      return;
    }
    if (approve && !window.confirm(`Valider définitivement ${row.reference} (${fmt(Number(row.amount))} XAF) ?`)) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("admin_validate_manual_payment", {
        p_payment_id: row.id,
        p_approve: approve,
        p_reason: approve ? null : trimmed,
      });
      if (error) throw error;
      setReason("");
      notify(approve ? `Paiement ${row.reference} validé et journalisé.` : `Paiement ${row.reference} rejeté et journalisé.`);
      await load();
    } catch (rpcError) {
      notify(rpcError instanceof Error ? rpcError.message : "Décision refusée.", "neutral");
    } finally {
      setBusy(false);
    }
  };

  const reasonOk = reason.trim().length >= 10;

  return (
    <section className="border-b border-lime-300/15 bg-emerald-950/95 px-4 pb-4 pt-4 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <button onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-lime-300/20 bg-emerald-900/40 px-4 py-3 text-left transition hover:bg-emerald-900/60" aria-expanded={open}>
          <span className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-lime-300 text-emerald-950"><Landmark size={18} /></span>
            <span>
              <span className="block text-sm font-black uppercase tracking-wide text-lime-300">Casquette Trésorier</span>
              <span className="block text-[11px] text-lime-100/60">Lecture seule : wallets, escrows, MoMo · réconciliation automatique · radar d'anomalies · exports journalisés</span>
            </span>
          </span>
          <ChevronDown size={18} className={`text-lime-300 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>

        {open && (
          <div className="mt-3 space-y-3">
            {/* Bandeau honnêteté : données simulées */}
            <div className="flex items-center gap-2 rounded-xl border border-yellow-400/25 bg-yellow-400/5 px-3 py-2 text-[11px] font-semibold text-yellow-200/90">
              <FlaskConical size={14} className="shrink-0" />
              <span>Pré-financement : les montants ci-dessous proviennent de transactions marquées <code className="rounded bg-emerald-900/60 px-1">is_simulated</code>. Aucun argent réel ne transite aujourd'hui.</span>
            </div>

            {loading && !overview ? (
              <p className="grid place-items-center py-10 text-xs text-lime-100/40"><LoaderCircle className="mb-2 animate-spin text-lime-300" size={22} />Chargement de la trésorerie…</p>
            ) : overview ? (
              <>
                {/* KPI */}
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-lime-300/70"><Banknote size={12} /> Wallets</span>
                    <span className="mt-1.5 block font-display text-2xl font-black tabular-nums text-lime-100"><AnimatedCounter value={Number(overview.wallets_total)} suffix=" XAF" /></span>
                    <span className="text-[10px] text-lime-100/40">{overview.wallets_count} compte(s) provisionné(s)</span>
                  </div>
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-lime-300/70"><ShieldCheck size={12} /> Sous escrow</span>
                    <span className="mt-1.5 block font-display text-2xl font-black tabular-nums text-yellow-300"><AnimatedCounter value={Number(overview.escrow_total)} suffix=" XAF" /></span>
                    <span className="text-[10px] text-lime-100/40">{overview.escrow_count} escrow(s) · {overview.escrow_shipped_count} expédié(s)</span>
                  </div>
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-lime-300/70"><ArrowDownLeft size={12} /> Dépôts − paiements</span>
                    <span className="mt-1.5 block font-display text-2xl font-black tabular-nums text-lime-100"><AnimatedCounter value={Number(overview.deposits_total) - Number(overview.order_payments_total)} suffix=" XAF" /></span>
                    <span className="text-[10px] text-lime-100/40">{fmt(Number(overview.deposits_total))} déposés · {fmt(Number(overview.order_payments_total))} encaissés</span>
                  </div>
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-lime-300/70"><CheckCircle2 size={12} /> Réconciliation</span>
                    <span className={`mt-1.5 block font-display text-2xl font-black tabular-nums ${Math.abs(Number(overview.recon_delta)) === 0 ? "text-emerald-300" : "text-rose-400"}`}>Δ {fmt(Number(overview.recon_delta))}</span>
                    <span className="text-[10px] text-lime-100/40">{Math.abs(Number(overview.recon_delta)) === 0 ? "Ledger aligné avec les soldes" : "Écart à investiguer"}</span>
                  </div>
                </div>

                <div className="grid gap-3 lg:grid-cols-[380px_1fr]">
                  {/* Radar + santé */}
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10px] font-black uppercase tracking-widest text-lime-300/70">Santé de la trésorerie</span>
                      {health && <span className={`font-display text-4xl font-black tabular-nums leading-none ${health.tone}`}>{health.score}<span className="text-base text-lime-100/30">/100</span></span>}
                    </div>
                    {health && <p className={`mt-1 text-[11px] font-bold uppercase tracking-wide ${health.tone}`}>{health.label}</p>}
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-emerald-900/70">
                      <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-300 transition-all duration-700" style={{ width: `${health?.score ?? 0}%` }} />
                    </div>
                    <ul className="mt-3 space-y-1.5">
                      {radar.map((item, index) => (
                        <li key={index} className="flex items-start gap-2 rounded-lg border border-lime-300/10 bg-emerald-900/30 px-2.5 py-1.5 text-[11px] leading-snug text-lime-100/80">
                          {item.level === "ok" ? <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-400" /> : item.level === "warn" ? <AlertTriangle size={13} className="mt-0.5 shrink-0 text-yellow-300" /> : <XCircle size={13} className="mt-0.5 shrink-0 text-rose-400" />}
                          <span>{item.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Onglets données */}
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1 rounded-lg bg-emerald-900/50 p-1">
                        {([["flux", "Flux"], ["escrows", "Escrows"], ["momo", `MoMo (${overview.momo_claimed + overview.momo_seller_confirmed})`]] as Array<[Tab, string]>).map(([key, label]) => (
                          <button key={key} onClick={() => setTab(key)} className={`rounded-md px-3 py-1.5 text-[11px] font-black uppercase tracking-wide transition ${tab === key ? "bg-lime-300 text-emerald-950" : "text-lime-100/60 hover:text-lime-100"}`}>{label}</button>
                        ))}
                      </div>
                      <button onClick={() => void exportCsv()} className="inline-flex items-center gap-1.5 rounded-lg border border-lime-300/25 bg-emerald-900/40 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-lime-300 transition hover:bg-emerald-900/70"><Download size={12} /> Exporter CSV</button>
                    </div>

                    {tab === "flux" && (
                      <ul className="mt-2 max-h-72 divide-y divide-lime-300/8 overflow-y-auto">
                        {ledger.map((row, index) => {
                          const incoming = row.kind === "wallet_deposit";
                          const isEscrow = row.kind.startsWith("escrow_");
                          return (
                            <li key={index} className="flex items-center justify-between gap-3 py-2 text-[12px]">
                              <span className="flex min-w-0 items-center gap-2">
                                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md ${isEscrow ? "bg-yellow-400/10 text-yellow-300" : incoming ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"}`}>{isEscrow ? <ShieldCheck size={12} /> : incoming ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}</span>
                                <span className="min-w-0">
                                  <span className="block truncate font-semibold text-lime-100/90">{row.counterparty}{row.is_simulated && <span className="ml-1.5 rounded bg-yellow-400/10 px-1 py-0.5 text-[8px] font-black uppercase text-yellow-300/80">simulé</span>}</span>
                                  <span className="block text-[9px] uppercase tracking-wide text-lime-100/35">{row.kind.split("_").join(" ")} · {new Date(row.created_at).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                                </span>
                              </span>
                              <span className="shrink-0 font-display text-sm font-black tabular-nums text-lime-100">{fmt(Number(row.amount))} <span className="text-[9px] text-lime-100/40">XAF</span></span>
                            </li>
                          );
                        })}
                        {ledger.length === 0 && <li className="py-6 text-center text-xs text-lime-100/35">Aucun flux enregistré.</li>}
                      </ul>
                    )}

                    {tab === "escrows" && (
                      <ul className="mt-2 max-h-72 divide-y divide-lime-300/8 overflow-y-auto">
                        {escrows.map((row, index) => (
                          <li key={index} className="flex items-center justify-between gap-3 py-2 text-[12px]">
                            <span className="min-w-0">
                              <span className="block font-mono text-[11px] font-semibold text-lime-100/90">{row.transaction_ref}{row.is_simulated && <span className="ml-1.5 rounded bg-yellow-400/10 px-1 py-0.5 text-[8px] font-black uppercase text-yellow-300/80">simulé</span>}</span>
                              <span className="block text-[9px] uppercase tracking-wide text-lime-100/35">{row.order_number} · {row.status}</span>
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1">
                              <span className="font-display text-sm font-black tabular-nums text-lime-100">{fmt(Number(row.amount))} <span className="text-[9px] text-lime-100/40">XAF</span></span>
                              <span className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase ${ageBadge(Number(row.age_hours))}`}>{Math.round(Number(row.age_hours))} h</span>
                            </span>
                          </li>
                        ))}
                        {escrows.length === 0 && <li className="py-6 text-center text-xs text-lime-100/35">Aucun escrow.</li>}
                      </ul>
                    )}

                    {tab === "momo" && (
                      <div className="mt-2">
                        <label className="block text-[10px] font-bold uppercase tracking-wide text-lime-300/80">Motif de rejet (10 caractères min — obligatoire pour rejeter)</label>
                        <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={1} placeholder="Ex : montant déclaré différent du montant reçu…" className="mt-1 w-full resize-none rounded-lg border border-lime-300/20 bg-emerald-900/40 p-2 text-xs text-lime-100 outline-none placeholder:text-lime-100/25 focus:border-lime-300/50" />
                        <ul className="mt-2 max-h-56 divide-y divide-lime-300/8 overflow-y-auto">
                          {momo.map((row) => (
                            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[12px]">
                              <span className="min-w-0">
                                <span className="block font-mono text-[11px] font-semibold text-lime-100/90">{row.reference} <span className="ml-1 rounded bg-emerald-900/70 px-1.5 py-0.5 text-[8px] font-black uppercase text-lime-100/50">{row.method === "mtn_momo" ? "MTN" : "Orange"}</span></span>
                                <span className="block text-[9px] uppercase tracking-wide text-lime-100/35">{row.sender_name ?? "Expéditeur ?"} · {row.status.split("_").join(" ")} · {new Date(row.created_at).toLocaleDateString("fr-FR")}</span>
                              </span>
                              <span className="flex shrink-0 items-center gap-2">
                                <span className="font-display text-sm font-black tabular-nums text-lime-100">{fmt(Number(row.amount))} <span className="text-[9px] text-lime-100/40">XAF</span></span>
                                {row.status === "seller_confirmed" && <button disabled={busy} onClick={() => void decideMomo(row, true)} className="rounded-lg bg-emerald-500/15 px-2 py-1.5 text-[10px] font-black uppercase text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-30">Valider</button>}
                                {(row.status === "claimed_paid" || row.status === "seller_confirmed") && <button disabled={busy || !reasonOk} onClick={() => void decideMomo(row, false)} className="rounded-lg bg-rose-500/15 px-2 py-1.5 text-[10px] font-black uppercase text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-30">Rejeter</button>}
                              </span>
                            </li>
                          ))}
                          {momo.length === 0 && <li className="py-6 text-center text-xs text-lime-100/35"><Smartphone size={18} className="mx-auto mb-1.5 text-lime-300/40" />Aucun paiement MoMo pour l'instant. Les acheteurs paient hors app ; vous superviserez ici les dépôts déclarés.</li>}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="py-8 text-center text-xs text-lime-100/40">Trésorerie indisponible (rôle treasury requis).</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
