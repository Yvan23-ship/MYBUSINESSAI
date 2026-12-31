import { MessagesPanel } from "../components/MessagesPanel";

// Page /messages — liste réelle des conversations (avatar, nom, dernier message,
// date/heure, indicateur non lu) puis vue de la conversation, branchée sur la
// messagerie Supabase temps réel existante.
export function MessagesPage({
  context,
  onSent,
}: {
  context?: { listingId?: string; sellerName?: string };
  onSent: () => void;
}) {
  return (
    <div className="min-h-[100dvh] bg-[#f7f5ed] pb-24 pt-[68px] sm:pt-[72px]">
      <div className="mx-auto flex w-full max-w-6xl flex-col px-3 py-4 sm:px-6 sm:py-6">
        <div className="mb-4 px-1">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-emerald-700">Messagerie</p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] text-emerald-950 sm:text-3xl">Échangez directement avec vos contacts</h1>
        </div>
        <div className="h-[calc(100dvh-68px-7.5rem)] min-h-[520px] overflow-hidden rounded-2xl border border-stone-200 bg-[#faf9f4] shadow-xl sm:h-[calc(100dvh-72px-8rem)]">
          <MessagesPanel
            variant="page"
            initialListingId={context?.listingId}
            initialSellerName={context?.sellerName}
            onSent={onSent}
          />
        </div>
      </div>
    </div>
  );
}
