import { ProfilePanel } from "../components/ProfilePanel";
import { Leaf } from "lucide-react";
import type { Order, Product } from "../lib/marketplace";
import type { DoubleScanResult } from "../lib/database";

// Page /profil — espace membre : informations du compte, commandes, offres,
// certification et portefeuille (via l'onglet Aperçu).
export function ProfilPage({
  userName,
  userVerified,
  verificationStatus,
  orders,
  products,
  onRequireAuth,
  onPublish,
  onEditProfile,
  onRequestVerification,
  onLogout,
  onBoost,
}: {
  userName: string;
  userVerified: boolean;
  verificationStatus?: "pending" | "approved" | "rejected";
  orders: Order[];
  products: Product[];
  onRequireAuth: () => void;
  onPublish: () => void;
  onEditProfile: () => void;
  onRequestVerification: (note: string, documentUrl?: string, documentUrl2?: string) => Promise<DoubleScanResult | void> | DoubleScanResult | void;
  onLogout: () => Promise<void> | void;
  onBoost?: (product: Product) => void;
}) {
  return (
    <div className="min-h-[100dvh] bg-[#f7f5ed] pb-28 pt-[68px] sm:pt-[72px]">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {!userName ? (
          <div className="mx-auto max-w-lg rounded-[1.5rem] border border-stone-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-950 text-lime-300"><Leaf size={28} /></span>
            <h1 className="mt-6 font-display text-3xl font-semibold tracking-[-0.03em] text-emerald-950">Votre espace vous attend</h1>
            <p className="mt-3 text-sm leading-6 text-stone-500">Connectez-vous pour voir vos commandes, vos offres, votre portefeuille et gérer votre certification.</p>
            <button onClick={onRequireAuth} className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald-950 px-6 text-sm font-black text-white transition hover:bg-emerald-800">Se connecter / Créer un compte</button>
          </div>
        ) : (
          <ProfilePanel
            variant="page"
            userName={userName}
            userVerified={userVerified}
            verificationStatus={verificationStatus}
            orders={orders}
            products={products}
            onClose={() => undefined}
            onPublish={onPublish}
            onEditProfile={onEditProfile}
            onRequestVerification={onRequestVerification}
            onLogout={onLogout}
            onBoost={onBoost}
          />
        )}
      </div>
    </div>
  );
}
