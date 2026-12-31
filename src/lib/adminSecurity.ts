import { supabase } from "./supabase";

export type AdminRole = "super_admin" | "moderation" | "treasury" | "support" | "analytics";

export const adminRoleLabel: Record<AdminRole, string> = {
  super_admin: "Super administrateur",
  moderation: "Modération",
  treasury: "Trésorier",
  support: "Support",
  analytics: "Analyse",
};

const SESSION_STORAGE_KEY = "economia-admin-session";

export class AdminLoginError extends Error {
  retryAfterSeconds?: number;
  code: string;
  constructor(message: string, code: string, retryAfterSeconds?: number) {
    super(message);
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function extractFunctionError(error: unknown): Promise<{ code: string; retryAfterSeconds?: number } | null> {
  try {
    const context = (error as { context?: Response })?.context;
    if (!context) return null;
    const body = (await context.json()) as { error?: string; retry_after_seconds?: number };
    if (!body?.error) return null;
    return { code: String(body.error), retryAfterSeconds: body.retry_after_seconds };
  } catch {
    return null;
  }
}

/**
 * Connexion administrateur en 2 paliers :
 * 1) l'Edge Function `admin-login` (throttle 5 échecs / 15 min + classe admin) rend des jetons ;
 * 2) le client élève ensuite la session en AAL2 via MFA TOTP.
 */
export async function adminLogin(email: string, password: string): Promise<{ userId: string; roles: AdminRole[] }> {
  if (!supabase) throw new AdminLoginError("Supabase n'est pas configuré.", "not_configured");

  const { data, error } = await supabase.functions.invoke<{
    access_token: string;
    refresh_token: string;
    user: { id: string };
    roles: AdminRole[];
    error?: string;
    retry_after_seconds?: number;
  }>("admin-login", { body: { email, password } });

  if (error) {
    const extracted = await extractFunctionError(error);
    if (extracted?.code === "locked") {
      throw new AdminLoginError(
        "Trop de tentatives. Le compte administrateur est verrouillé pendant 15 minutes.",
        "locked",
        extracted.retryAfterSeconds ?? 900,
      );
    }
    if (extracted?.code === "not_admin") {
      throw new AdminLoginError("Ce compte n'appartient pas à la classe administrateur.", "not_admin");
    }
    if (extracted?.code) {
      throw new AdminLoginError("Connexion administrateur impossible pour le moment.", extracted.code);
    }
    throw new AdminLoginError("Connexion administrateur impossible.", "network");
  }
  if (!data?.access_token || !data.roles?.length) {
    throw new AdminLoginError("Connexion administrateur impossible.", "invalid_response");
  }

  const { error: sessionError } = await supabase.auth.setSession({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  });
  if (sessionError) throw new AdminLoginError("Session admin impossible à ouvrir.", "session");

  return { userId: data.user.id, roles: data.roles };
}

// ---------- MFA TOTP ----------

export async function listMfaFactors() {
  if (!supabase) return { totp: [] as Array<{ id: string; friendly_name?: string; status?: string }> };
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return { totp: (data.totp ?? []) as Array<{ id: string; friendly_name?: string; status?: string }> };
}

export async function unenrollMfaFactor(factorId: string): Promise<void> {
  if (!supabase) return;
  await supabase.auth.mfa.unenroll({ factorId }).catch(() => undefined);
}

export async function enrollMfaFactor() {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `ECONOMIA Admin ${new Date().toISOString().slice(0, 10)}` });
  if (error) throw error;
  return data as {
    id: string;
    totp: { qr_code: string; secret: string; uri: string };
  };
}

export async function challengeAndVerifyMfa(factorId: string, code: string) {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw new Error("Code invalide ou expiré. Vérifiez votre application d'authentification.");
  return data;
}

export async function currentAssuranceLevel(): Promise<{ current: string; next: string }> {
  if (!supabase) return { current: "aal1", next: "aal1" };
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !data) return { current: "aal1", next: "aal1" };
  return { current: data.currentLevel ?? "aal1", next: data.nextLevel ?? "aal1" };
}

// ---------- Sessions admin (inactivité 15 min / durée max 8 h) ----------

export interface AdminSessionInfo {
  sessionId: string;
  expiresAt: string | null;
}

export async function openAdminSession(): Promise<AdminSessionInfo> {
  if (!supabase) throw new Error("Supabase n'est pas configuré.");
  const { data, error } = await supabase.rpc("admin_session_open");
  if (error) throw new Error("Ouverture de la session admin impossible (MFA requis).");
  const row = Array.isArray(data) ? data[0] : data;
  const info = { sessionId: String(row?.session_id ?? row?.[0] ?? ""), expiresAt: row?.expires_at ? String(row.expires_at) : null };
  if (!info.sessionId) throw new Error("Session admin introuvable.");
  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(info));
  return info;
}

export function readStoredAdminSession(): AdminSessionInfo | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminSessionInfo;
    return parsed?.sessionId ? parsed : null;
  } catch {
    return null;
  }
}

export async function heartbeatAdminSession(sessionId: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("admin_session_heartbeat", { p_session_id: sessionId });
  if (error || data === false) return false;
  return true;
}

// ---------- Rôles de l'admin connecté (RLS : lecture de ses propres rôles en AAL2) ----------

export async function fetchMyAdminRoles(): Promise<AdminRole[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("admin_role_grants").select("role");
  if (error || !Array.isArray(data)) return [];
  return data.map((row) => row.role as AdminRole);
}

export async function closeAdminSession(sessionId: string): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc("admin_session_close", { p_session_id: sessionId });
  } finally {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

export async function signOutAdmin(): Promise<void> {
  if (!supabase) return;
  const stored = readStoredAdminSession();
  if (stored) await closeAdminSession(stored.sessionId);
  await supabase.auth.signOut();
}

// ---------- Journal d'audit (lecture + écriture via fonctions contrôlées) ----------

export interface AdminAuditEntry {
  id: number;
  actor_id: string | null;
  actor_role: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  detail: Record<string, unknown>;
  entry_hash: string;
  created_at: string;
}

export async function fetchAdminAuditLog(limit = 50): Promise<AdminAuditEntry[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("admin_audit_log")
    .select("id, actor_id, actor_role, action, target_type, target_id, detail, entry_hash, created_at")
    .order("id", { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as AdminAuditEntry[];
}

export async function logAdminAction(
  action: string,
  targetType?: string,
  targetId?: string,
  detail?: Record<string, unknown>,
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc("admin_log", {
      p_action: action,
      p_target_type: targetType ?? null,
      p_target_id: targetId ?? null,
      p_detail: detail ?? {},
    });
  } catch {
    // L'audit ne doit jamais faire échouer l'action métier ; l'échec sera visible dans le journal.
  }
}
