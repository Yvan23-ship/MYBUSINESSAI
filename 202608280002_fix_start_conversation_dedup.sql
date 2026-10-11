-- Corrige start_conversation() : la recherche d'une conversation existante ne doit
-- dépendre que de la PAIRE d'utilisateurs, jamais de l'annonce à l'origine du contact.
-- Avant ce correctif, contacter la même personne via une deuxième annonce (ou recliquer
-- "Contacter le vendeur") créait un nouveau fil à chaque fois au lieu de réutiliser le
-- fil déjà ouvert entre ces deux personnes.
create or replace function public.start_conversation(target_listing_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  target_seller_id uuid;
  result_id uuid;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  select seller_id into target_seller_id
  from public.listings
  where id = target_listing_id and status = 'published';
  if target_seller_id is null then raise exception 'Listing unavailable'; end if;
  if target_seller_id = current_user_id then raise exception 'Cannot contact yourself'; end if;

  -- Toute conversation existante où les deux personnes sont déjà membres, quelle que
  -- soit l'annonce d'origine (les conversations restent 1-à-1 dans l'app actuelle).
  select cm1.conversation_id into result_id
  from public.conversation_members cm1
  join public.conversation_members cm2
    on cm2.conversation_id = cm1.conversation_id and cm2.user_id = target_seller_id
  where cm1.user_id = current_user_id
  limit 1;

  if result_id is null then
    insert into public.conversations (listing_id) values (target_listing_id) returning id into result_id;
    insert into public.conversation_members (conversation_id, user_id)
    values (result_id, current_user_id), (result_id, target_seller_id);
  else
    -- Remonte le fil existant en tête de liste plutôt que d'en créer un nouveau.
    update public.conversations set updated_at = now() where id = result_id;
  end if;
  return result_id;
end;
$$;
