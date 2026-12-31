import { useState } from "react";
import {
  ArrowRight,
  Briefcase,
  Building2,
  Camera,
  Clapperboard,
  Megaphone,
  Package,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { StoryComposer } from "../components/Stories";

// Page /publier — porte d'entrée unique pour publier sur Économia.
// Chaque carte est fonctionnelle (ouvre le flux correspondant) ; aucune carte factice.
export function PublierPage({
  isAuthenticated,
  onRequireAuth,
  onPublishListing,
  onPublishOpportunity,
  onPublishVideo,
  onOpenBusinessSpace,
  onStoryPublished,
}: {
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onPublishListing: () => void;
  onPublishOpportunity: () => void;
  onPublishVideo: () => void;
  onOpenBusinessSpace: () => void;
  onStoryPublished: () => void;
}) {
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);

  const gate = (action: () => void) => () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    action();
  };

  const options = [
    {
      icon: Package,
      title: "Publier un produit",
      description: "Agricole, artisanal, mode, maison… avec photo, prix et stock.",
      action: gate(onPublishListing),
    },
    {
      icon: Wrench,
      title: "Publier un service",
      description: "Savoir-faire, prestation ou mission — devis et contact direct.",
      action: gate(onPublishListing),
    },
    {
      icon: Briefcase,
      title: "Publier une opportunité",
      description: "Investissement, financement, transport, partenariat ou demande pro.",
      action: gate(onPublishOpportunity),
    },
    {
      icon: Clapperboard,
      title: "Publier une vidéo éducative",
      description: "Tutoriel, démonstration ou présentation d'entreprise pour Économia Media.",
      action: gate(onPublishVideo),
    },
    {
      icon: Camera,
      title: "Publier une story",
      description: "Photo ou vidéo visible 24 h, reliée à un produit ou à votre page.",
      action: gate(() => setStoryComposerOpen(true)),
    },
    {
      icon: Megaphone,
      title: "Publier une actualité",
      description: "Nouveauté, événement ou annonce sur votre page d'entreprise.",
      action: gate(onOpenBusinessSpace),
    },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#f7f5ed] pb-28 pt-[68px] sm:pt-[72px]">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 md:px-8">
        <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-emerald-700"><Building2 size={15} /> Espace de publication</p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-emerald-950 sm:text-6xl">Que voulez-vous partager ?</h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-stone-600 sm:text-base">Choisissez le format adapté à votre message. Tout est publié immédiatement — l'administration modère a posteriori.</p>

        {!isAuthenticated && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
            <p className="text-sm font-bold text-amber-900">Vous devez être connecté pour publier.</p>
            <button onClick={onRequireAuth} className="rounded-full bg-emerald-950 px-5 py-2.5 text-xs font-black text-white">Se connecter</button>
          </div>
        )}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {options.map(({ icon: Icon, title, description, action }) => (
            <button
              key={title}
              onClick={action}
              className="group flex min-h-44 flex-col rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-lg"
            >
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-800 transition group-hover:bg-lime-300 group-hover:text-emerald-950">
                <Icon size={22} />
              </span>
              <span className="mt-4 flex items-center justify-between gap-2 text-base font-black text-emerald-950">{title}<ArrowRight size={17} className="shrink-0 text-stone-300 transition group-hover:translate-x-1 group-hover:text-emerald-800" /></span>
              <span className="mt-1.5 text-xs leading-5 text-stone-500">{description}</span>
            </button>
          ))}
        </div>

        <p className="mt-8 flex items-center justify-center gap-2 text-center text-[11px] font-semibold text-stone-400"><ShieldCheck size={13} /> Publication immédiate · modération a posteriori par l'administration Économia.</p>
      </div>

      {storyComposerOpen && (
        <StoryComposer
          onClose={() => setStoryComposerOpen(false)}
          onCreated={() => {
            setStoryComposerOpen(false);
            onStoryPublished();
          }}
        />
      )}
    </div>
  );
}
