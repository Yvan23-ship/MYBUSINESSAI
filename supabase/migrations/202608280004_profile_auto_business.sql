-- Chaque compte devient automatiquement "sa page" (façon Facebook) : plus d'étape
-- séparée de création d'entreprise. Une ligne businesses est créée dès l'inscription,
-- avec tous les champs de contenu vides par défaut — l'utilisateur les complète ensuite
-- depuis "Ma page" (ex "Espace entreprise").
--
-- Remarque : je n'ai pas la définition exacte de handle_new_profile_trust_score /
-- handle_new_profile_wallet (elles ne sont pas dans les fichiers de migration suivis
-- par ce dépôt — probablement appliquées directement au dashboard). Ce trigger suit donc
-- le style visible dans 202608010001 (handle_new_user) : security definer, search_path
-- vide, insertion minimale avec valeurs par défaut.

-- Slug lisible et unique, dérivé du nom + des 8 derniers caractères de l'UUID du compte
-- (pas de risque de collision, aucune boucle de retry nécessaire).
create or replace function public.generate_business_slug(display_name text, owner_id uuid)
returns text
language sql
immutable
as $$
  select coalesce(
    nullif(regexp_replace(regexp_replace(lower(trim(display_name)), '[^a-z0-9]+', '-', 'g'), '(^-+|-+$)', '', 'g'), ''),
    'membre'
  ) || '-' || right(replace(owner_id::text, '-', ''), 8);
$$;

-- Une seule page par compte : nécessaire pour l'upsert idempotent ci-dessous, et cohérent
-- avec ce que le frontend impose déjà (createBusiness refusait une deuxième entreprise).
alter table public.businesses add constraint businesses_owner_id_key unique (owner_id);

create or replace function public.handle_new_profile_business()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.businesses (owner_id, name, slug, is_active)
  values (new.id, new.display_name, public.generate_business_slug(new.display_name, new.id), true)
  on conflict (owner_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_profile_created_business on public.profiles;
create trigger on_profile_created_business after insert on public.profiles for each row execute function public.handle_new_profile_business();

-- Backfill : les comptes déjà inscrits avant ce correctif reçoivent leur page maintenant.
insert into public.businesses (owner_id, name, slug, is_active)
select p.id, p.display_name, public.generate_business_slug(p.display_name, p.id), true
from public.profiles p
left join public.businesses b on b.owner_id = p.id
where b.id is null;
