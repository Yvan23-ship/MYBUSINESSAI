import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { BadgeCheck, CheckCircle2, Factory, Leaf, LoaderCircle, Search, ShieldQuestion, XCircle } from "lucide-react";
import { verifyWatermarkSeal, type SealVerification } from "../lib/seals";

// Page publique /verifier — le « certificat » des vidéos Économia.
// N'importe qui peut coller un code ECO-XXXXXX trouvé sur une vidéo
// (notre insigne en bas à droite) et savoir AVANT de la partager
// si elle vient bien d'Économia, par qui, et depuis quand.
export function VerifySealPage() {
  const [searchParams] = useSearchParams();
  const [draft, setDraft] = useState(() => (searchParams.get("code") ?? "").toUpperCase());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SealVerification | null>(null);
  const [error, setError] = useState("");

  const check = async (raw: string) => {
    const code = raw.trim().toUpperCase();
    if (!code) return;
    setBusy(true);
    setError("");
    try {
      setResult(await verifyWatermarkSeal(code));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Vérification impossible pour le moment.");
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (searchParams.get("code")) void check(String(searchParams.get("code")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const kindLabel: Record<string, string> = {
    educational_video: "Vidéo éducative",
    business_post: "Publication entreprise",
    story: "Story",
  };

  return (
    <div className="min-h-[100dvh] bg-emerald-950 text-white">
      {/* Halo floral décor — évoque l'insigne gravé dans les vidéos */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-lime-400/10 blur-3xl" />
        <div className="absolute -bottom-40 -right-32 h-[28rem] w-[28rem] rounded-full bg-emerald-400/10 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-[100dvh] max-w-3xl flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-8">
        <header className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-lime-300 transition hover:text-lime-200">
            <Leaf size={20} />
            <span className="font-display text-xl font-semibold tracking-tight">Économia</span>
          </Link>
          <span className="rounded-full border border-white/15 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-white/60">Scellé de marque</span>
        </header>

        <main className="flex flex-1 flex-col justify-center py-10">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.25em] text-lime-300"><Factory size={14} /> Preuve d'origine</p>
            <h1 className="mt-4 text-balance font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Chaque vidéo Économia porte<br />
              <span className="text-lime-300">une fleur invisible… et indélébile.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-7 text-white/70">
              Nos vidéos publiées portent dans <strong className="text-white">chaque frame</strong> un scellé unique (ex. <span className="font-mono text-lime-200">ECO-A3F9K2</span>) — en bas à droite, à côté de notre marque.
              Si la vidéo est copiée, montée ou partagée ailleurs, le scellé voyage avec elle. Collez-le ici : vous saurez instantanément si elle est authentique.
            </p>
          </motion.div>

          {/* Zone de vérification */}
          <form
            onSubmit={(event) => { event.preventDefault(); void check(draft); }}
            className="mt-8 flex flex-col gap-3 sm:flex-row"
          >
            <label className="relative flex-1">
              <span className="sr-only">Code du scellé</span>
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 10))}
                placeholder="ECO-XXXXXX"
                autoComplete="off"
                spellCheck={false}
                className="h-14 w-full rounded-2xl border border-white/15 bg-white/5 px-5 font-mono text-lg tracking-[0.18em] text-lime-200 outline-none backdrop-blur-sm transition placeholder:text-white/25 focus:border-lime-400 focus:bg-white/10"
              />
            </label>
            <button
              type="submit"
              disabled={busy || draft.trim().length < 4}
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-lime-400 px-6 text-sm font-black text-emerald-950 transition hover:bg-lime-300 disabled:opacity-40"
            >
              {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Search size={18} />}
              Vérifier le scellé
            </button>
          </form>
          {error && <p className="mt-3 flex items-center gap-2 text-sm font-bold text-rose-300"><XCircle size={16} /> {error}</p>}

          {/* Résultat */}
          {result && (
            <motion.div
              key={result.code + String(result.found)}
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.4 }}
              className={`mt-6 rounded-3xl border p-6 backdrop-blur-sm ${result.found ? "border-lime-400/40 bg-lime-400/10" : "border-amber-400/30 bg-amber-400/5"}`}
            >
              {result.found ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-lime-300"><CheckCircle2 size={22} /><span className="text-sm font-black uppercase tracking-[0.18em]">Scellé authentique</span></span>
                    <span className="rounded-full bg-black/40 px-3 py-1 font-mono text-xs font-bold text-lime-200">{result.code}</span>
                  </div>
                  <h2 className="mt-4 text-balance font-display text-2xl font-semibold leading-snug">{result.title}</h2>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                    <div className="rounded-2xl bg-black/25 p-3">
                      <dt className="text-[10px] font-black uppercase tracking-widest text-white/50">Publiée par</dt>
                      <dd className="mt-1 flex items-center gap-1.5 font-bold">{result.creator}{result.certified && <BadgeCheck size={15} className="shrink-0 text-lime-300" aria-label="Profil certifié Double Scan" />}</dd>
                    </div>
                    <div className="rounded-2xl bg-black/25 p-3">
                      <dt className="text-[10px] font-black uppercase tracking-widest text-white/50">Type</dt>
                      <dd className="mt-1 font-bold">{kindLabel[result.kind] ?? result.kind}</dd>
                    </div>
                    <div className="rounded-2xl bg-black/25 p-3">
                      <dt className="text-[10px] font-black uppercase tracking-widest text-white/50">Depuis le</dt>
                      <dd className="mt-1 font-bold">{new Date(result.publishedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</dd>
                    </div>
                  </dl>
                  {result.certified && <p className="mt-4 flex items-center gap-2 text-xs font-bold text-lime-200/90"><BadgeCheck size={14} /> Créateur certifié Double Scan — identité vérifiée par l'équipe Économia.</p>}
                  {result.mediaUrl && (
                    <a href={result.mediaUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold text-white/80 transition hover:border-lime-400 hover:text-lime-200">Voir la vidéo sur Économia</a>
                  )}
                </>
              ) : (
                <div className="flex items-start gap-4">
                  <ShieldQuestion size={30} className="mt-0.5 shrink-0 text-amber-300" />
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-amber-200">Scellé introuvable</h2>
                    <p className="mt-2 text-sm leading-6 text-white/70">
                      Aucun scellé <span className="font-mono text-amber-200">{result.code}</span> n'existe dans le registre Économia. La vidéo est peut-être <strong className="text-white">antérieure à cette fonctionnalité</strong>, re-filmée, ou <strong className="text-white">pas du tout publiée sur Économia</strong>. Dans le doute : ne lui accordez pas votre confiance.
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-[10px] text-white/40">
          <span>Le scellé est gravé dans les pixels de la vidéo — il survit au téléchargement, au recadrage et au montage.</span>
          <Link to="/" className="font-bold text-white/60 transition hover:text-lime-300">economia-ten.vercel.app →</Link>
        </footer>
      </div>
    </div>
  );
}
