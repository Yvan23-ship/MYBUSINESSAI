-- Réglages plateforme pilotés par l'administrateur.
-- Cas d'usage n°1 : « Publication directe » des annonces — un bouton dans l'espace
-- admin décide si les annonces créées sont visibles IMMÉDIATEMENT (status = 'published')
-- ou restent en validation préalable (status = 'pending').
-- La modération a posteriori reste toujours disponible : masquer / supprimer depuis
-- l'espace admin (Écriture via service_role uniquement — aucune policy publique).

create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  description text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid
);

alter table public.platform_settings enable row level security;
-- La table pré-existe (migration 202612270003_manual_momo_payments) avec :
--   - une policy SELECT publique ("platform settings are public") utilisée par MoMo ;
--   - une policy UPDATE/INSERT admin ("admins edit platform settings", is_admin()).
-- get_public_settings() restreint la lecture anonyme aux seules clés non sensibles,
-- et admin_set_platform_setting() (is_admin() requis) ajoute une trace d'audit.

insert into public.platform_settings (key, value, description)
values (
  'auto_publish_listings',
  'false'::jsonb,
  'Publication directe des annonces : visibles immédiatement sans validation admin préalable. L''administrateur masque/supprime ensuite depuis son espace.'
)
on conflict (key) do nothing;

-- Lecture publique (anon + authenticated) des clés explicitement non sensibles de la plateforme.
create or replace function public.get_public_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  from public.platform_settings
  where key in ('auto_publish_listings');
$$;

revoke all on function public.get_public_settings() from public;
grant execute on function public.get_public_settings() to anon, authenticated;

-- Bascule réservée aux administrateurs (toggle dans l'espace admin) + journal d'audit.
create or replace function public.admin_set_platform_setting(p_key text, p_value jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Réservé aux administrateurs.';
  end if;
  if p_key not in ('auto_publish_listings') then
    raise exception 'Clé de réglage inconnue : %', p_key;
  end if;

  insert into public.platform_settings (key, value, description, updated_at, updated_by)
  values (
    p_key,
    p_value,
    coalesce((select description from public.platform_settings where key = p_key), ''),
    now(),
    auth.uid()
  )
  on conflict (key) do update
    set value = excluded.value,
        updated_at = now(),
        updated_by = excluded.updated_by
  returning updated_at into v_updated_at;

  insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
  values (
    auth.uid(),
    'admin',
    'platform_setting_update',
    'platform_setting',
    p_key,
    jsonb_build_object('value', p_value)
  );

  return jsonb_build_object('key', p_key, 'value', p_value, 'updated_at', v_updated_at);
end;
$$;

revoke all on function public.admin_set_platform_setting(text, jsonb) from public;
grant execute on function public.admin_set_platform_setting(text, jsonb) to authenticated;

-- Trace d'installation
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'platform_settings_installed', 'migration', '202612310012',
        '{"feature":"auto_publish_listings"}'::jsonb);
