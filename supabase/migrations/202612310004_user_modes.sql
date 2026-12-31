-- =====================================================================
-- ECONOMIA — Modes du Compte Général (V4)
-- 1 compte = 1 mode actif à la fois (Vendeur / Acheteur / Investisseur / Transporteur).
-- Wallet, Trust Score et historique sont conservés à chaque changement.
-- Additive et idempotente.
-- =====================================================================

do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_mode') then
    create type public.user_mode as enum ('vendeur', 'acheteur', 'investisseur', 'transporteur');
  end if;
end $$;

alter table public.profiles add column if not exists active_mode public.user_mode;

create table if not exists public.user_mode_history (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  from_mode  public.user_mode,
  to_mode    public.user_mode not null,
  changed_at timestamptz not null default now()
);

create index if not exists user_mode_history_user on public.user_mode_history (user_id, changed_at desc);

alter table public.user_mode_history enable row level security;
drop policy if exists user_mode_history_select on public.user_mode_history;
create policy user_mode_history_select on public.user_mode_history
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin_aal2());
-- Aucune policy d'écriture client : tout passe par set_active_mode().
revoke all on public.user_mode_history from anon, authenticated;
grant select on public.user_mode_history to authenticated;

-- Basculer de mode (ou l'activer pour la première fois). Atomique :
-- profil + historique en une transaction. Wallet/Trust Score inchangés.
create or replace function public.set_active_mode(p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_new public.user_mode;
  v_old public.user_mode;
  v_mode_text text := lower(btrim(coalesce(p_mode, '')));
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if v_mode_text not in ('vendeur', 'acheteur', 'investisseur', 'transporteur') then
    raise exception 'invalid_mode';
  end if;

  select active_mode into v_old from public.profiles where id = v_uid;
  v_new := v_mode_text::public.user_mode;

  update public.profiles set active_mode = v_new where id = v_uid;

  insert into public.user_mode_history (user_id, from_mode, to_mode)
  values (v_uid, v_old, v_new);

  return jsonb_build_object('user_id', v_uid, 'active_mode', v_new, 'previous_mode', v_old);
end $$;

grant execute on function public.set_active_mode(text) to authenticated;
