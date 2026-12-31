import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, LoaderCircle, LockKeyhole, QrCode, ShieldCheck } from "lucide-react";
import { ModalShell } from "./ModalShell";
import {
  adminLogin,
  adminRoleLabel,
  challengeAndVerifyMfa,
  currentAssuranceLevel,
  enrollMfaFactor,
  listMfaFactors,
  unenrollMfaFactor,
  openAdminSession,
  AdminLoginError,
  type AdminRole,
  type AdminSessionInfo,
} from "../lib/adminSecurity";

type Step = "credentials" | "verify" | "enroll";

export function AdminAccessModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (roles: AdminRole[], session: AdminSessionInfo) => Promise<void> | void;
}) {
  const [step, setStep] = useState<Step>("credentials");
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [factorId, setFactorId] = useState<string>("");
  const [qrSvg, setQrSvg] = useState<string>("");
  const [manualSecret, setManualSecret] = useState<string>("");
  const [error, setError] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lockedSecondsLeft, setLockedSecondsLeft] = useState(0);

  useEffect(() => {
    if (lockedSecondsLeft <= 0) return;
    const timer = window.setInterval(() => setLockedSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [lockedSecondsLeft]);

  const completeSignIn = async (verifiedRoles: AdminRole[]) => {
    const session = await openAdminSession();
    await onSuccess(verifiedRoles, session);
  };

  const submitCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = new FormData(event.currentTarget);
      const { roles: grantedRoles } = await adminLogin(String(data.get("email") ?? ""), String(data.get("password") ?? ""));
      setRoles(grantedRoles);
      const { totp } = await listMfaFactors();
      const level = await currentAssuranceLevel();
      if (level.current === "aal2") {
        await completeSignIn(grantedRoles);
        return;
      }
      const verifiedFactors = totp.filter((factor) => factor.status === "verified");
      if (verifiedFactors.length > 0) {
        setFactorId(verifiedFactors[0].id);
        setStep("verify");
      } else {
        // Nettoyer les enrôlements abandonnés pour que le QR affiché corresponde au facteur vérifié.
        await Promise.all(totp.map((factor) => unenrollMfaFactor(factor.id)));
        const enrollment = await enrollMfaFactor();
        setFactorId(enrollment.id);
        setQrSvg(enrollment.totp?.qr_code ?? "");
        setManualSecret(enrollment.totp?.secret ?? "");
        setStep("enroll");
      }
    } catch (submitError) {
      if (submitError instanceof AdminLoginError) {
        if (submitError.code === "locked") setLockedSecondsLeft(submitError.retryAfterSeconds ?? 900);
        setError(submitError.message);
      } else {
        setError("Connexion administrateur impossible. Vérifiez vos identifiants.");
      }
    } finally {
      setLoading(false);
    }
  };

  const submitMfa = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = new FormData(event.currentTarget);
      await challengeAndVerifyMfa(factorId, String(data.get("code") ?? "").replace(/\s+/g, ""));
      await completeSignIn(roles);
    } catch (mfaError) {
      setError(mfaError instanceof Error ? mfaError.message : "Code invalide.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell onClose={onClose} label="Accès administrateur sécurisé">
      {step === "credentials" && (
        <form onSubmit={submitCredentials} className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-6 min-[380px]:pt-10 sm:p-10">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-950 text-lime-300"><LockKeyhole size={24} /></span>
          <h2 className="mt-6 font-display text-3xl font-semibold text-emerald-950">Accès administration</h2>
          <p className="mt-2 flex items-center gap-2 text-sm leading-6 text-stone-600"><ShieldCheck size={16} className="shrink-0 text-emerald-700" />Compte administrateur séparé — MFA obligatoire, tentatives limitées, chaque action est journalisée.</p>
          {lockedSecondsLeft > 0 ? (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-center">
              <p className="text-sm font-bold text-amber-800">Compte verrouillé temporairement</p>
              <p className="mt-1 font-display text-3xl font-black tabular-nums text-amber-900">{Math.floor(lockedSecondsLeft / 60)}:{String(lockedSecondsLeft % 60).padStart(2, "0")}</p>
              <p className="mt-1 text-xs text-amber-700">Trop de tentatives échouées. Réessayez après le compte à rebours.</p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <label className="block text-sm font-semibold text-stone-700">E-mail administrateur<input name="email" type="email" required autoFocus placeholder="admin@votre-domaine.com" autoComplete="username" className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" /></label>
              <label className="block text-sm font-semibold text-stone-700">Mot de passe<span className="relative mt-2 block"><input name="password" type={showCode ? "text" : "password"} required minLength={8} placeholder="Votre mot de passe" autoComplete="current-password" className="w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 pr-12 font-normal outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" /><button type="button" onClick={() => setShowCode((current) => !current)} className="absolute right-3 top-2.5 grid h-9 w-9 place-items-center text-stone-400" aria-label="Afficher le mot de passe">{showCode ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
            </div>
          )}
          {error && <p className="mt-2 text-xs font-bold text-rose-700">{error}</p>}
          <button disabled={loading || lockedSecondsLeft > 0} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 py-4 text-sm font-black text-white hover:bg-emerald-800 disabled:opacity-60">
            {loading ? <LoaderCircle size={17} className="animate-spin" /> : <>Continuer <ArrowRight size={17} /></>}
          </button>
          <p className="mt-4 text-center text-[10px] leading-4 text-stone-400">5 tentatives échouées = verrouillage 15 minutes. Chaque tentative est enregistrée.</p>
        </form>
      )}
      {step === "verify" && (
        <form onSubmit={submitMfa} className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-6 min-[380px]:pt-10 sm:p-10">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-950 text-lime-300"><ShieldCheck size={24} /></span>
          <h2 className="mt-6 font-display text-3xl font-semibold text-emerald-950">Vérification MFA</h2>
          <p className="mt-2 text-sm leading-6 text-stone-600">Entrez le code à 6 chiffres généré par votre application d'authentification (Google Authenticator, Authy…).</p>
          <div className="mt-3 flex flex-wrap gap-1.5">{roles.map((role) => <span key={role} className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-900">{adminRoleLabel[role]}</span>)}</div>
          <label className="mt-6 block text-sm font-semibold text-stone-700">Code de vérification<input name="code" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" required autoFocus maxLength={6} placeholder="123 456" className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-4 text-center font-mono text-2xl tracking-[0.4em] outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" /></label>
          {error && <p className="mt-2 text-xs font-bold text-rose-700">{error}</p>}
          <button disabled={loading} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 py-4 text-sm font-black text-white hover:bg-emerald-800 disabled:opacity-60">{loading ? <LoaderCircle size={17} className="animate-spin" /> : <>Ouvrir le tableau de bord <ArrowRight size={17} /></>}</button>
        </form>
      )}
      {step === "enroll" && (
        <form onSubmit={submitMfa} className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-9 min-[380px]:p-6 min-[380px]:pt-10 sm:p-10">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-950 text-lime-300"><QrCode size={22} /></span>
          <h2 className="mt-4 font-display text-2xl font-semibold leading-7 text-emerald-950">Activez le MFA</h2>
          <p className="mt-1.5 text-[13px] leading-5 text-stone-600">Scannez ce QR avec Google Authenticator ou Authy, puis entrez le code généré. À faire une seule fois.</p>
          <div className="mt-4 grid place-items-center rounded-2xl border border-stone-200 bg-white p-3">
            {qrSvg.startsWith("data:") ? (
              <img src={qrSvg} alt="QR code MFA" className="h-40 w-40" />
            ) : qrSvg ? (
              <div className="h-40 w-40 [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
            ) : (
              <QrCode size={96} className="text-stone-300" />
            )}
          </div>
          {manualSecret && <p className="mt-2 max-w-full break-all rounded-xl bg-stone-100 px-3 py-2 text-center font-mono text-[10px] leading-4 text-stone-600">Clé manuelle : {manualSecret}</p>}
          <label className="mt-4 block text-sm font-semibold text-stone-700">Code de vérification<input name="code" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" required autoFocus maxLength={6} placeholder="123456" className="mt-2 w-full rounded-xl border border-stone-200 bg-white px-4 py-3.5 text-center font-mono text-2xl tracking-[0.4em] outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100" /></label>
          {error && <p className="mt-2 text-xs font-bold text-rose-700">{error}</p>}
          <button disabled={loading} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 py-4 text-sm font-black text-white hover:bg-emerald-800 disabled:opacity-60">{loading ? <LoaderCircle size={17} className="animate-spin" /> : <><CheckCircle2 size={17} /> Activer et ouvrir le tableau de bord</>}</button>
        </form>
      )}
    </ModalShell>
  );
}
