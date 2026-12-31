import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, History, LoaderCircle, LogOut, TimerReset } from "lucide-react";
import {
  adminRoleLabel,
  fetchAdminAuditLog,
  heartbeatAdminSession,
  signOutAdmin,
  type AdminAuditEntry,
  type AdminRole,
  type AdminSessionInfo,
} from "../lib/adminSecurity";

const HEARTBEAT_INTERVAL_MS = 60_000;
const HEARTBEAT_THROTTLE_MS = 30_000;

export function AdminSessionBar({
  roles,
  session,
  onExpired,
  onLogout,
}: {
  roles: AdminRole[];
  session: AdminSessionInfo;
  onExpired: () => void;
  onLogout: () => void;
}) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [audit, setAudit] = useState<AdminAuditEntry[] | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const lastBeat = useRef(0);
  const expiredRef = useRef(false);

  const beat = useCallback(async () => {
    if (expiredRef.current) return;
    const now = Date.now();
    if (now - lastBeat.current < HEARTBEAT_THROTTLE_MS) return;
    lastBeat.current = now;
    const alive = await heartbeatAdminSession(session.sessionId);
    if (!alive && !expiredRef.current) {
      expiredRef.current = true;
      onExpired();
    }
  }, [session.sessionId, onExpired]);

  // Battement immédiat + intervalle, et à chaque interaction utilisateur (throttlé).
  useEffect(() => {
    void beat();
    const interval = window.setInterval(() => void beat(), HEARTBEAT_INTERVAL_MS);
    const onActivity = () => void beat();
    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("keydown", onActivity);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
    };
  }, [beat]);

  const toggleAudit = async () => {
    const next = !panelOpen;
    setPanelOpen(next);
    if (next && audit === null) {
      setAuditLoading(true);
      try {
        setAudit(await fetchAdminAuditLog(50));
      } finally {
        setAuditLoading(false);
      }
    }
  };

  const logout = async () => {
    setLoggingOut(true);
    try {
      await signOutAdmin();
    } finally {
      onLogout();
    }
  };

  return (
    <div className="relative sticky top-0 z-40 border-b border-lime-300/20 bg-emerald-950 text-lime-100 shadow-[0_10px_40px_rgba(0,0,0,0.35)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lime-300/70 to-transparent" />
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2 sm:gap-3 sm:px-6">
        <span className="inline-flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-lime-300 font-display text-[13px] font-black text-emerald-950">É</span>
          <span className="text-[11px] font-black uppercase tracking-[0.18em] text-lime-300">Économia <span className="text-lime-100/50">Admin</span></span>
          <span className="hidden items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-400/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-rose-300 sm:inline-flex"><span className="live-dot inline-block h-1.5 w-1.5 rounded-full bg-rose-400" /> Prod</span>
        </span>
        <span className="hidden items-center gap-1.5 rounded-full border border-lime-400/30 bg-lime-400/10 px-2.5 py-1 text-[10px] font-bold text-lime-200 md:inline-flex">
          <TimerReset size={12} /> Expiration auto après 15 min d'inactivité
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          {roles.map((role) => (
            <span key={role} className="rounded-full bg-lime-300 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-950">{adminRoleLabel[role]}</span>
          ))}
          <button onClick={() => void toggleAudit()} className="inline-flex items-center gap-1.5 rounded-lg border border-lime-300/25 px-2.5 py-1.5 text-[11px] font-bold text-lime-200 transition hover:bg-lime-300/10" aria-expanded={panelOpen}>
            <History size={13} /> Journal <ChevronDown size={12} className={`transition-transform ${panelOpen ? "rotate-180" : ""}`} />
          </button>
          <button onClick={() => void logout()} disabled={loggingOut} className="inline-flex items-center gap-1.5 rounded-lg bg-lime-300 px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wide text-emerald-950 transition hover:bg-lime-200 disabled:opacity-60">
            {loggingOut ? <LoaderCircle size={13} className="animate-spin" /> : <LogOut size={13} />} Déconnexion
          </button>
        </div>
      </div>
      {panelOpen && (
        <div className="border-t border-lime-300/10 bg-emerald-950/95">
          <div className="mx-auto max-h-72 max-w-7xl overflow-y-auto px-4 py-3 sm:px-6">
            {auditLoading ? (
              <p className="flex items-center gap-2 py-4 text-xs text-lime-200/80"><LoaderCircle size={14} className="animate-spin" /> Chargement du journal…</p>
            ) : audit && audit.length > 0 ? (
              <ol className="divide-y divide-lime-300/10 text-[11px]">
                {audit.map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                    <span className="font-mono text-lime-400/80">#{entry.id}</span>
                    <span className="font-semibold text-lime-100">{entry.action}</span>
                    {entry.target_type && <span className="text-lime-200/60">{entry.target_type}{entry.target_id ? ` · ${entry.target_id.slice(0, 12)}` : ""}</span>}
                    <span className="text-lime-200/40">{new Date(entry.created_at).toLocaleString("fr-FR")}</span>
                    <span className="font-mono text-[9px] uppercase text-lime-200/30" title={`Empreinte ${entry.entry_hash}`}>{entry.entry_hash?.slice(0, 12)}…</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-4 text-xs text-lime-200/60">Aucune entrée pour le moment. Les actions administrateur apparaîtront ici, chaînées par empreinte SHA-256.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
