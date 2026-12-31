-- =====================================================================
-- ECONOMIA — Fondation de sécurité administrateur (Phase 1)
-- Séparée du compte utilisateur : classe admin dédiée (rôles RBAC, MFA/AAL2,
-- journal d'audit chaîné, throttling de connexion, session d'inactivité).
-- Additive uniquement : aucune table existante n'est supprimée ou modifiée.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- 1. Rôles admin (4 casquettes + super admin racine) ----------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'admin_role') then
    create type public.admin_role as enum ('super_admin', 'moderation', 'treasury', 'support', 'analytics');
  end if;
end $$;

create table if not exists public.admin_role_grants (
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       public.admin_role not null,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  note       text,
  primary key (user_id, role)
);

alter table public.admin_role_grants enable row level security;

-- Un admin AAL2 (MFA vérifiée) peut voir ses propres rôles ; le super admin voit tout.
drop policy if exists admin_role_grants_select on public.admin_role_grants;
create policy admin_role_grants_select on public.admin_role_grants
  for select to authenticated
  using (
    coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
    and (
      user_id = auth.uid()
      or exists (select 1 from public.admin_role_grants g where g.user_id = auth.uid() and g.role = 'super_admin')
    )
  );
-- Aucune policy INSERT/UPDATE/DELETE : l'écriture passe uniquement par des fonctions
-- SECURITY DEFINER (phases suivantes) ; jamais depuis un client.
revoke all on public.admin_role_grants from anon, authenticated;
grant select on public.admin_role_grants to authenticated;

-- ---------- 2. Journal d'audit admin immuable, chaîné par hachage ----------
create table if not exists public.admin_audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references auth.users(id) on delete set null,
  actor_role  text not null default 'unknown',
  action      text not null check (char_length(action) between 3 and 120),
  target_type text,
  target_id   text,
  detail      jsonb not null default '{}'::jsonb,
  prev_hash   text,
  entry_hash  text not null,
  created_at  timestamptz not null
);

create or replace function public.admin_audit_chain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_at := coalesce(new.created_at, now());
  select entry_hash into new.prev_hash
  from public.admin_audit_log
  order by id desc
  limit 1;
  new.entry_hash := encode(
    extensions.digest(
      coalesce(new.prev_hash, 'genesis') || '|' ||
      coalesce(new.actor_id::text, 'anonymous') || '|' ||
      coalesce(new.actor_role, 'unknown') || '|' ||
      new.action || '|' ||
      coalesce(new.target_type, '-') || '|' ||
      coalesce(new.target_id, '-') || '|' ||
      coalesce(new.detail::text, '{}') || '|' ||
      new.created_at::text,
      'sha256'
    ),
    'hex'
  );
  return new;
end $$;

drop trigger if exists admin_audit_log_chain on public.admin_audit_log;
create trigger admin_audit_log_chain
  before insert on public.admin_audit_log
  for each row execute function public.admin_audit_chain();

alter table public.admin_audit_log enable row level security;

drop policy if exists admin_audit_log_select on public.admin_audit_log;
create policy admin_audit_log_select on public.admin_audit_log
  for select to authenticated
  using (
    coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
    and exists (select 1 from public.admin_role_grants g where g.user_id = auth.uid())
  );
-- Écriture uniquement via public.admin_log() (SECURITY DEFINER).
revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;
-- Immuabilité : personne via l'API ne peut modifier/supprimer le journal.
revoke update, delete, truncate on public.admin_audit_log from public, anon, authenticated;

-- ---------- 3. Tentatives de connexion (throttling 5 échecs / 15 min) ----------
create table if not exists public.admin_login_attempts (
  id         bigint generated always as identity primary key,
  email      text not null,
  success    boolean not null,
  ip         text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists admin_login_attempts_email_time on public.admin_login_attempts (email, created_at desc);
alter table public.admin_login_attempts enable row level security;
-- Aucune policy : aucun accès direct client. Lecture/écriture via fonctions uniquement.
revoke all on public.admin_login_attempts from anon, authenticated;

-- Consultable AVANT connexion (l'Edge Function s'en sert pour bloquer).
create or replace function public.admin_login_throttle(p_email text)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  fail_count int;
  oldest     timestamptz;
begin
  select count(*), min(created_at)
    into fail_count, oldest
  from public.admin_login_attempts
  where email = lower(trim(p_email))
    and not success
    and created_at > now() - interval '15 minutes';

  if fail_count >= 5 then
    return query select false,
      greatest(1, ceil(extract(epoch from (oldest + interval '15 minutes') - now()))::integer + 1);
  else
    return query select true, 0;
  end if;
end $$;

grant execute on function public.admin_login_throttle(text) to anon, authenticated;

-- Enregistrement d'une tentative (appelé par l'Edge Function admin-login).
create or replace function public.admin_record_login_attempt(p_email text, p_success boolean, p_ip text default null, p_user_agent text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_login_attempts (email, success, ip, user_agent)
  values (lower(trim(p_email)), p_success, p_ip, p_user_agent);
end $$;

grant execute on function public.admin_record_login_attempt(text, boolean, text, text) to anon, authenticated;

-- ---------- 4. Sessions admin : inactivité 15 min / durée max 8 h ----------
create table if not exists public.admin_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  created_at       timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  expires_at       timestamptz not null default now() + interval '8 hours',
  revoked_at       timestamptz
);

create index if not exists admin_sessions_user on public.admin_sessions (user_id, expires_at);
alter table public.admin_sessions enable row level security;

drop policy if exists admin_sessions_select on public.admin_sessions;
create policy admin_sessions_select on public.admin_sessions
  for select to authenticated
  using (user_id = auth.uid() and coalesce((auth.jwt() ->> 'aal') = 'aal2', false));
revoke all on public.admin_sessions from anon, authenticated;
grant select on public.admin_sessions to authenticated;

-- Ouvrir une session admin : exige AAL2 (MFA vérifiée) + rôle admin quelconque.
create or replace function public.admin_session_open()
returns table (session_id uuid, last_activity_at timestamptz, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  s   public.admin_sessions%rowtype;
begin
  if uid is null or coalesce((auth.jwt() ->> 'aal') <> 'aal2', true)
     or not exists (select 1 from public.admin_role_grants g where g.user_id = uid) then
    raise exception 'not_authorized';
  end if;

  insert into public.admin_sessions (user_id) values (uid) returning * into s;
  return query select s.id, s.last_activity_at, s.expires_at;
end $$;

grant execute on function public.admin_session_open() to authenticated;

-- Heartbeat : rafraîchit la dernière activité. Renvoie false si expirée/révoquée/inactive > 15 min.
create or replace function public.admin_session_heartbeat(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.admin_sessions%rowtype;
begin
  select * into s from public.admin_sessions where id = p_session_id and user_id = auth.uid();

  if not found then
    return false;
  end if;

  if s.revoked_at is not null or s.expires_at <= now() or s.last_activity_at < now() - interval '15 minutes' then
    update public.admin_sessions set revoked_at = coalesce(revoked_at, now()) where id = s.id;
    return false;
  end if;

  update public.admin_sessions set last_activity_at = now() where id = s.id;
  return true;
end $$;

grant execute on function public.admin_session_heartbeat(uuid) to authenticated;

-- Fermeture explicite (déconnexion) : la session ne peut plus être réutilisée.
create or replace function public.admin_session_close(p_session_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.admin_sessions
     set revoked_at = coalesce(revoked_at, now())
   where id = p_session_id and user_id = auth.uid();
$$;

grant execute on function public.admin_session_close(uuid) to authenticated;

-- ---------- 5. Aides de rôle (prérequis MFA AAL2 partout) ----------
create or replace function public.is_admin_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
     and exists (select 1 from public.admin_role_grants g where g.user_id = auth.uid());
$$;

grant execute on function public.is_admin_aal2() to authenticated;

create or replace function public.has_admin_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false)
     and exists (
       select 1 from public.admin_role_grants g
       where g.user_id = auth.uid()
         and (g.role::text = p_role or g.role = 'super_admin')
     );
$$;

grant execute on function public.has_admin_role(text) to authenticated;

-- ---------- 6. Écriture dans le journal d'audit (seule porte d'entrée) ----------
create or replace function public.admin_log(p_action text, p_target_type text default null, p_target_id text default null, p_detail jsonb default '{}'::jsonb, p_actor_role text default null)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id bigint;
begin
  if not public.is_admin_aal2() then
    raise exception 'not_authorized';
  end if;

  insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
  values (auth.uid(), coalesce(p_actor_role, 'admin'), p_action, p_target_type, p_target_id, coalesce(p_detail, '{}'::jsonb))
  returning id into new_id;

  return new_id;
end $$;

grant execute on function public.admin_log(text, text, text, jsonb, text) to authenticated;

-- ---------- 7. Aménagement du compte admin historique en classe séparée ----------
-- 1ed31268-... = l'unique profil role='admin' du projet MyBUsinessAI.
insert into public.admin_role_grants (user_id, role, granted_by, note)
values ('1ed31268-f3c2-4a8d-bca7-c1b1d4639b90', 'super_admin', null, 'racine fondation admin')
on conflict (user_id, role) do nothing;

-- Trace d'amorçage dans le journal (l'entrée sera chaînée).
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'admin_foundation_installed', 'migration', '202612310002', '{"phase": "phase1"}'::jsonb);
