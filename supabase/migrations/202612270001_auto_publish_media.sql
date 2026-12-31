-- Publication immédiate des contenus médias utilisateurs (produits/services, vidéos
-- éducatives, stories) : ils deviennent visibles dès leur publication, AVANT validation.
-- La modération se fait APRÈS coup : l'administrateur masque/rejette depuis son
-- tableau de bord (listings / educational_videos / stories -> hidden | rejected).
--
-- Règles INSERT uniquement : les lectures publiques restent filtrées sur
-- status = 'published', et les mises à jour admin restent réservées is_admin().

-- 1) Les auteurs peuvent publier directement en 'published'.
drop policy if exists "Sellers create listings" on public.listings;
create policy "Sellers create listings" on public.listings
  for insert to authenticated
  with check (seller_id = (select auth.uid()) and status in ('draft', 'pending', 'published'));

drop policy if exists "Authors create stories" on public.stories;
create policy "Authors create stories" on public.stories
  for insert to authenticated
  with check (author_id = (select auth.uid()) and status in ('draft', 'pending', 'published'));

drop policy if exists "Creators submit educational videos" on public.educational_videos;
create policy "Creators submit educational videos" on public.educational_videos
  for insert to authenticated
  with check (creator_id = (select auth.uid()) and status in ('draft', 'pending', 'published'));

-- 2) Backfill : le contenu existant en attente devient public (cohérent avec la
--    nouvelle règle « publier d'abord, modérer ensuite »).
update public.listings
  set status = 'published', published_at = coalesce(published_at, now())
  where status = 'pending';

update public.educational_videos
  set status = 'published', published_at = coalesce(published_at, now())
  where status = 'pending';

update public.stories
  set status = 'published'
  where status = 'pending';
