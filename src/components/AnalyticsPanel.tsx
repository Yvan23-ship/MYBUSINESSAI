import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartPie,
  ChevronDown,
  Download,
  Filter,
  LoaderCircle,
  Minus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { logAdminAction } from "../lib/adminSecurity";
import { AnimatedCounter } from "./AnimatedCounter";

interface AnalyticsOverview {
  generated_at: string;
  profiles_30d: number;
  profiles_prev_30d: number;
  listings_30d: number;
  listings_prev_30d: number;
  orders_30d: number;
  orders_prev_30d: number;
  gmv_30d: number;
  gmv_prev_30d: number;
  total_profiles: number;
  total_published: number;
  total_completed_orders: number;
  orders_in_progress: number;
  gmv_in_progress: number;
  orders_cancelled: number;
  avg_trust: number;
  funnel_profiles: number;
  funnel_sellers: number;
  funnel_buyers: number;
  funnel_orders: number;
  trust_0_39: number;
  trust_40_59: number;
  trust_60_74: number;
  trust_75_100: number;
  recent_orders: Array<{ order_number: string; total_amount: number; currency: string; created_at: string }>;
}

const fmt = (n: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Math.round(n));

// Delta vs période précédente — vert si hausse (les 4 KPI sont "plus = mieux").
function Delta({ current, previous }: { current: number; previous: number }) {
  const cur = Number(current) || 0;
  const prev = Number(previous) || 0;
  if (prev === 0 && cur === 0) return <span className="inline-flex items-center gap-1 text-[10px] font-bold text-lime-100/35"><Minus size={10} /> stable</span>;
  if (prev === 0) return <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300"><ArrowUpRight size={11} /> nouveau</span>;
  const pct = ((cur - prev) / prev) * 100;
  const up = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold tabular-nums ${up ? "text-emerald-300" : "text-rose-300"}`}>
      {up ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
      {up ? "+" : ""}{pct.toFixed(0)} % vs 30 j préc.
    </span>
  );
}

export function AnalyticsPanel({ onNotify }: { onNotify?: (message: string, tone?: "success" | "neutral") => void }) {
  const [open, setOpen] = useState(true);
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const notify = (message: string, tone: "success" | "neutral" = "success") => onNotify?.(message, tone);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data: payload, error } = await supabase.rpc("admin_analytics_overview");
    if (error) {
      notify(error.message || "Analyse indisponible (rôle analytics requis).", "neutral");
    } else {
      setData(payload as AnalyticsOverview);
    }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = async () => {
    if (!data) return;
    const rows: string[] = [
      "metrique;valeur;periode",
      `nouveaux_membres;${data.profiles_30d};30j`,
      `membres_periode_precedente;${data.profiles_prev_30d};30j_prec`,
      `annonces_publiees;${data.listings_30d};30j`,
      `annonces_periode_precedente;${data.listings_prev_30d};30j_prec`,
      `commandes_completees;${data.orders_30d};30j`,
      `gmv_completee_xaf;${data.gmv_30d};30j`,
      `commandes_en_cours;${data.orders_in_progress};total`,
      `gmv_en_cours_xaf;${data.gmv_in_progress};total`,
      `membres_total;${data.total_profiles};total`,
      `annonces_publiees_total;${data.total_published};total`,
      `trust_score_moyen;${data.avg_trust};total`,
      `funnel_vendeurs;${data.funnel_sellers};total`,
      `funnel_acheteurs;${data.funnel_buyers};total`,
    ];
    const blob = new Blob([`﻿${rows.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `economia-analyse-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    await logAdminAction("analytics_export", "analytics", undefined, { period: "30d_vs_prev", totals: data.total_profiles });
    notify("Export Analyse généré — journalisé.");
  };

  const funnel = data
    ? [
        { label: "Membres inscrits", value: data.funnel_profiles, icon: Users },
        { label: "Vendeurs actifs (publié)", value: data.funnel_sellers, icon: Sparkles },
        { label: "Acheteurs (commande non annulée)", value: data.funnel_buyers, icon: ShoppingBag },
        { label: "Commandes complétées", value: data.funnel_orders, icon: ShieldCheck },
      ]
    : [];
  const funnelMax = Math.max(1, ...funnel.map((step) => step.value));
  const trustBuckets = data
    ? [
        { label: "0 – 39", value: data.trust_0_39, bar: "bg-rose-400", text: "text-rose-300" },
        { label: "40 – 59", value: data.trust_40_59, bar: "bg-yellow-300", text: "text-yellow-200" },
        { label: "60 – 74", value: data.trust_60_74, bar: "bg-lime-300", text: "text-lime-200" },
        { label: "75 – 100", value: data.trust_75_100, bar: "bg-emerald-400", text: "text-emerald-300" },
      ]
    : [];
  const trustMax = Math.max(1, ...trustBuckets.map((bucket) => bucket.value));

  return (
    <section className="border-b border-lime-300/15 bg-emerald-950/95 px-4 pb-4 pt-4 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <button onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-lime-300/20 bg-emerald-900/40 px-4 py-3 text-left transition hover:bg-emerald-900/60" aria-expanded={open}>
          <span className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-lime-300 text-emerald-950"><ChartPie size={18} /></span>
            <span>
              <span className="block text-sm font-black uppercase tracking-wide text-lime-300">Casquette Analyse</span>
              <span className="block text-[11px] text-lime-100/60">Lecture seule : croissance 30 j vs précédents, entonnoir, Trust — chiffres réels calculés à la volée</span>
            </span>
          </span>
          <ChevronDown size={18} className={`text-lime-300 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>

        {open && (
          <div className="mt-3 space-y-3">
            {loading && !data ? (
              <p className="grid place-items-center py-10 text-xs text-lime-100/40"><LoaderCircle className="mb-2 animate-spin text-lime-300" size={22} />Chargement de l'analyse…</p>
            ) : data ? (
              <>
                {/* KPI ligne — pattern Stripe : période + comparaison */}
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                    <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-lime-300/70"><Users size={11} /> Nouveaux membres</span>
                    <span className="mt-1.5 block font-display text-2xl font-black tabular-nums text-lime-100"><AnimatedCounter value={data.profiles_30d} /></span>
                    <Delta current={data.profiles_30d} previous={data.profiles_prev_30d} />
                  </div>
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                    <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-lime-300/70"><Sparkles size={11} /> Annonces publiées</span>
                    <span className="mt-1.5 block font-display text-2xl font-black tabular-nums text-lime-100"><AnimatedCounter value={data.listings_30d} /></span>
                    <Delta current={data.listings_30d} previous={data.listings_prev_30d} />
                  </div>
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                    <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-lime-300/70"><ShoppingBag size={11} /> Commandes (30 j)</span>
                    <span className="mt-1.5 block font-display text-2xl font-black tabular-nums text-yellow-300"><AnimatedCounter value={data.orders_in_progress} /></span>
                    <span className="text-[10px] font-bold text-lime-100/40">en cours · {fmt(Number(data.gmv_in_progress))} XAF sous séquestre</span>
                  </div>
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-3">
                    <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-lime-300/70"><ShieldCheck size={11} /> GMV complétée</span>
                    <span className="mt-1.5 block font-display text-2xl font-black tabular-nums text-lime-100"><AnimatedCounter value={Number(data.gmv_30d)} suffix=" XAF" /></span>
                    <Delta current={Number(data.gmv_30d)} previous={Number(data.gmv_prev_30d)} />
                  </div>
                  <div className="col-span-2 rounded-xl border border-lime-300/15 bg-emerald-950 p-3 md:col-span-1">
                    <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-lime-300/70"><ShieldCheck size={11} /> Trust moyen</span>
                    <span className="mt-1.5 block font-display text-2xl font-black tabular-nums text-lime-300"><AnimatedCounter value={data.avg_trust} suffix=" /100" /></span>
                    <span className="text-[10px] font-bold text-lime-100/40">{data.total_completed_orders} vente(s) complétée(s) à ce jour</span>
                  </div>
                </div>

                <div className="grid gap-3 lg:grid-cols-2">
                  {/* Entonnoir */}
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-lime-300/70"><Filter size={11} /> Entonnoir de conversion</span>
                      <button onClick={() => void exportCsv()} className="inline-flex items-center gap-1 rounded-md border border-lime-300/25 px-2 py-1 text-[9px] font-bold uppercase text-lime-300 transition hover:bg-lime-300/10"><Download size={10} /> CSV</button>
                    </div>
                    <ol className="mt-3 space-y-2.5">
                      {funnel.map((step, index) => {
                        const width = Math.max(3, (step.value / funnelMax) * 100);
                        const pctOfTop = (step.value / funnelMax) * 100;
                        return (
                          <li key={index}>
                            <div className="flex items-baseline justify-between gap-2 text-[11px]">
                              <span className="flex items-center gap-1.5 font-semibold text-lime-100/85"><step.icon size={12} className="text-lime-300/70" />{step.label}</span>
                              <span className="font-display text-sm font-black tabular-nums text-lime-100">{fmt(step.value)} <span className="text-[9px] font-bold text-lime-100/35">· {pctOfTop.toFixed(0)} %</span></span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-emerald-900/70">
                              <motion.div className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-lime-400 to-lime-300" initial={{ width: 0 }} animate={{ width: `${width}%` }} transition={{ duration: 0.8, delay: index * 0.12, ease: [0.22, 1, 0.36, 1] }} />
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                    <p className="mt-3 text-[10px] leading-4 text-lime-100/35">Entonnoir calculé sur les données réelles : inscriptions → vendeurs publiés → acheteurs (commande non annulée) → commandes complétées. 0 complétée à ce jour : les commandes sont encore en phase séquestre (pré-financement).</p>
                  </div>

                  {/* Distribution Trust */}
                  <div className="rounded-xl border border-lime-300/15 bg-emerald-950 p-4">
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-lime-300/70"><ShieldCheck size={11} /> Distribution du Trust Score</span>
                    <ol className="mt-3 space-y-2.5">
                      {trustBuckets.map((bucket) => (
                        <li key={bucket.label} className="flex items-center gap-2">
                          <span className={`w-14 shrink-0 font-mono text-[10px] font-bold tabular-nums ${bucket.text}`}>{bucket.label}</span>
                          <div className="h-5 flex-1 overflow-hidden rounded-md bg-emerald-900/70">
                            <motion.div className={`h-full rounded-md ${bucket.bar} opacity-80`} initial={{ width: 0 }} animate={{ width: `${Math.max(4, (bucket.value / trustMax) * 100)}%` }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
                          </div>
                          <span className="w-8 shrink-0 text-right font-display text-sm font-black tabular-nums text-lime-100">{bucket.value}</span>
                        </li>
                      ))}
                    </ol>
                    {/* Dernières commandes — table-first (Stripe) */}
                    <div className="mt-4 border-t border-lime-300/10 pt-3">
                      <span className="text-[10px] font-black uppercase tracking-widest text-lime-300/70">Dernières commandes</span>
                      <ul className="mt-2 divide-y divide-lime-300/8">
                        {data.recent_orders.map((order) => (
                          <li key={order.order_number} className="flex items-center justify-between gap-3 py-1.5 text-[11px]">
                            <span className="font-mono text-lime-100/80">{order.order_number}</span>
                            <span className="hidden text-[9px] uppercase text-lime-100/30 sm:inline">{new Date(order.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })}</span>
                            <span className="font-display font-black tabular-nums text-lime-100">{fmt(Number(order.total_amount))} <span className="text-[8px] text-lime-100/35">{order.currency}</span></span>
                          </li>
                        ))}
                        {data.recent_orders.length === 0 && <li className="py-3 text-center text-[10px] text-lime-100/35">Aucune commande pour l'instant.</li>}
                      </ul>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <p className="py-8 text-center text-xs text-lime-100/40">Analyse indisponible (rôle analytics requis).</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
