import { useEffect, useState } from "react";
import { Megaphone, ArrowRight, Sparkles } from "lucide-react";
import { fetchRecentCommunityPosts, type CommunityPost } from "../lib/database";
import { BusinessPostCard, type FeedBusiness } from "./BusinessPostCard";

// Feed communauté façon Instagram : les dernières publications des pages entreprise,
// en masonry responsive. Données réelles (table business_posts, lecture publique).
export function CommunityFeed({
  onOpenBusiness,
  onShareBusiness,
  onPublish,
}: {
  onOpenBusiness: (ownerId: string) => void;
  onShareBusiness?: (ownerId: string, name: string) => void;
  onPublish?: () => void;
}) {
  const [posts, setPosts] = useState<CommunityPost[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchRecentCommunityPosts(12)
      .then((result) => { if (!cancelled) setPosts(result); })
      .catch(() => { if (!cancelled) setPosts([]); });
    return () => { cancelled = true; };
  }, []);

  if (posts === null) {
    // Squelettes de chargement — perçu comme une app sociale native.
    return (
      <div className="mt-8 columns-1 gap-5 sm:columns-2 xl:columns-3" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div key={index} className="mb-5 break-inside-avoid overflow-hidden rounded-2xl border border-stone-200 bg-white">
            <div className="flex items-center gap-3 p-4">
              <div className="h-11 w-11 animate-pulse rounded-full bg-stone-200" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-2/5 animate-pulse rounded-full bg-stone-200" />
                <div className="h-2.5 w-3/5 animate-pulse rounded-full bg-stone-100" />
              </div>
            </div>
            <div className={`animate-pulse bg-stone-100 ${index % 3 === 0 ? "h-56" : "h-36"}`} />
            <div className="space-y-2 p-4">
              <div className="h-3 w-4/5 animate-pulse rounded-full bg-stone-100" />
              <div className="h-3 w-3/5 animate-pulse rounded-full bg-stone-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="mt-8 flex flex-col items-center gap-4 rounded-3xl border border-dashed border-emerald-300 bg-emerald-50/50 px-6 py-14 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-emerald-950 text-lime-300">
          <Megaphone size={24} />
        </span>
        <div>
          <p className="text-lg font-black text-emerald-950">Le feed est encore vierge</p>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-stone-500">
            Aucune entreprise n'a encore publié. Les pages qui publieront apparaîtront ici pour toute la communauté.
          </p>
        </div>
        {onPublish && (
          <button
            type="button"
            onClick={onPublish}
            className="flex items-center gap-2 rounded-full bg-emerald-950 px-6 py-3 text-xs font-black text-lime-300 transition hover:bg-emerald-900"
          >
            Publier la première publication <ArrowRight size={14} />
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="mt-8 columns-1 gap-5 sm:columns-2 xl:columns-3">
        {posts.map((post) => {
          const business: FeedBusiness = {
            name: post.businessName,
            ownerId: post.businessOwnerId,
            logoUrl: post.businessLogoUrl,
            sector: post.businessSector,
            city: post.businessCity,
            isVerified: post.businessVerified,
          };
          return (
            <div key={post.id} className="mb-5 break-inside-avoid">
              <BusinessPostCard
                post={post}
                canDelete={false}
                onDeleted={() => {}}
                business={business}
                onOpenBusiness={onOpenBusiness}
                onShare={onShareBusiness ? () => onShareBusiness(post.businessOwnerId, post.businessName) : undefined}
              />
            </div>
          );
        })}
      </div>
      <p className="flex items-center justify-center gap-2 text-[11px] font-semibold text-stone-400">
        <Sparkles size={12} aria-hidden="true" /> Publications récentes des pages entreprises d'Économia
      </p>
    </>
  );
}
