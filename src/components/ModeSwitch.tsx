import { useEffect, useState } from "react";
import { Check, ChevronDown, LoaderCircle, Sparkles, Wallet, ShieldCheck } from "lucide-react";
import { ModalShell } from "./ModalShell";
import { formatPrice } from "../lib/marketplace";
import { USER_MODES, fetchPreservedSnapshot, userModeLabel, type PreservedSnapshot, type UserMode } from "../lib/userMode";

export function ModeSwitch({
  currentMode,
  onSwitch,
  light,
}: {
  currentMode: UserMode | null;
  onSwitch: (mode: UserMode) => Promise<void> | void;
  light: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<UserMode | null>(null);
  const [snapshot, setSnapshot] = useState<PreservedSnapshot | null>(null);

  useEffect(() => {
    if (!open) return;
    void fetchPreservedSnapshot().then(setSnapshot).catch(() => setSnapshot(null));
  }, [open]);

  const activate = async (mode: UserMode) => {
    if (busy || mode === currentMode) return;
    setBusy(mode);
    try {
      await onSwitch(mode);
      setOpen(false);
    } finally {
      setBusy(null);
    }
  };

  const isNew = !currentMode;
  const label = userModeLabel(currentMode);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Changer de casquette"
        aria-label={isNew ? "Activer mon mode" : `Changer de casquette — mode actuel : ${label}`}
        className={
          isNew
            ? "relative inline-flex animate-pulse items-center gap-1.5 rounded-full bg-lime-300 px-3 py-2 text-[11px] font-black uppercase tracking-wide text-emerald-950 shadow-[0_0_0_4px_rgba(163,230,53,0.25)] transition hover:bg-lime-200"
            : `inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-black uppercase tracking-wide transition ${light ? "border-emerald-200 bg-emerald-50 text-emerald-950 hover:bg-emerald-100" : "border-white/25 text-white hover:bg-white/10"}`
        }
      >
        {isNew ? <Sparkles size={13} /> : <span aria-hidden>🎭</span>}
        <span className="max-w-[90px] truncate">{label}</span>
        <ChevronDown size={12} className="opacity-60" />
      </button>

      {open && (
        <ModalShell onClose={() => setOpen(false)} label={isNew ? "Bienvenue — active ton mode" : "Changer de casquette"}>
          <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 min-[380px]:p-6 min-[380px]:pt-8 sm:p-8">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-700">Compte Général</p>
            <h2 className="mt-1 font-display text-2xl font-semibold leading-8 text-emerald-950 sm:text-3xl">
              {isNew ? "Que veux-tu faire sur Économia ?" : "Changer de casquette"}
            </h2>
            <p className="mt-1.5 text-[13px] leading-5 text-stone-600">
              Un seul mode actif à la fois. Tu peux en changer à tout moment — <span className="font-semibold text-emerald-800">Wallet, Trust Score et historique sont conservés</span>.
            </p>

            <div className="mt-4 grid gap-2 min-[420px]:grid-cols-2">
              {USER_MODES.map((mode) => {
                const active = mode.id === currentMode;
                return (
                  <button
                    key={mode.id}
                    onClick={() => void activate(mode.id)}
                    disabled={busy !== null || active}
                    aria-pressed={active}
                    className={`group relative rounded-2xl border p-3 text-left transition min-[380px]:p-4 ${
                      active
                        ? `border-lime-400 bg-emerald-950 text-lime-300 ring-2 ${mode.ring}`
                        : "border-stone-200 bg-white hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg"
                    } disabled:cursor-default`}
                  >
                    <span className="text-2xl leading-none" aria-hidden>{mode.emoji}</span>
                    <span className={`mt-2 block text-[13px] font-black leading-4 ${active ? "text-lime-300" : "text-emerald-950"}`}>{mode.title}</span>
                    <span className={`mt-1 block text-[10px] leading-4 ${active ? "text-lime-100/70" : "text-stone-500"}`}>{mode.tagline}</span>
                    {active && (
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-lime-300 px-2 py-0.5 text-[9px] font-black uppercase text-emerald-950"><Check size={10} /> Actif</span>
                    )}
                    {busy === mode.id && (
                      <span className="absolute inset-0 grid place-items-center rounded-2xl bg-emerald-950/40"><LoaderCircle size={22} className="animate-spin text-lime-300" /></span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-900">
                <Wallet size={13} /> {snapshot?.walletBalance !== null && snapshot?.walletBalance !== undefined ? formatPrice(snapshot.walletBalance) : "Wallet"} <span className="text-emerald-600/60">· FCFA</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-900">
                <ShieldCheck size={13} /> Trust Score <span className="tabular-nums">{snapshot?.trustScore ?? "—"}</span>
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wide text-emerald-700/70">Conservés à chaque changement</span>
            </div>
          </div>
        </ModalShell>
      )}
    </>
  );
}
