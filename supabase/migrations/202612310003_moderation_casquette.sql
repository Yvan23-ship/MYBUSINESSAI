-- =====================================================================
-- ECONOMIA — Casquette Modération (Phase 1, première casquette)
-- Trust Score ajustable par l'admin, suspension de profil, tout audité
-- dans le journal chaîné admin_audit_log. Additive et idempotente.
-- =====================================================================

-- ---------- 1. Colonne d'ajustement manuel sur trust_scores ----------
create table if not exists public.trust_scores (
  profile_id              uuid primary key references public.profiles(id) on delete cascade,
  score                   integer not null default 50,
  successful_transactions integer not null default 0,
  disputes_opened         integer not null default 0,
  disputes_won            integer not null default 0,
  disputes_lost           integer not null default 0,
  disputes_abusive        integer not null default 0,
  cancellations           integer not null default 0,
  updated_at              timestamptz not null default now()
);

alter table public.trust_scores add column if not exists manual_adjustment integer not null default 0;

-- ---------- 2. Fil d'explication public du Trust Score ----------
create table if not exists public.trust_events (
  id         bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  delta      integer not null,
  source     text not null default 'admin_adjustment',
  reason     text,
  actor_id   uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists trust_events_profile on public.trust_events (profile_id, created_at desc);

alter table public.trust_events enable row level security;
drop policy if exists trust_events_select on public.trust_events;
create policy trust_events_select on public.trust_events
  for select to authenticated
  using (profile_id = auth.uid() or public.is_admin_aal2());
revoke all on public.trust_events from anon, authenticated;
grant select on public.trust_events to authenticated;

-- ---------- 3. Formule mise à jour : inclut manual_adjustment ----------
create or replace function public.refresh_trust_score(p_profile uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_successful integer;
  v_cancelled integer;
  v_opened integer;
  v_won integer;
  v_lost integer;
  v_abusive integer;
  v_manual integer;
  v_avg numeric;
  v_reviews integer;
  v_months numeric;
  v_verified boolean;
  v_score numeric;
begin
  if p_profile is null then
    return;
  end if;

  select count(*) into v_successful
  from public.orders o
  where o.seller_id = p_profile
    and (o.status = 'completed' or o.escrow_status in ('released', 'resolved'));

  select count(*) into v_cancelled
  from public.orders o
  where o.seller_id = p_profile and o.status = 'cancelled';

  select count(*) into v_opened
  from public.disputes d
  join public.orders o on o.id = d.order_id
  where o.seller_id = p_profile;

  select count(*) into v_won
  from public.dispute_decisions dd
  join public.disputes d on d.id = dd.dispute_id
  join public.orders o on o.id = d.order_id
  where o.seller_id = p_profile and dd.decision_type = 'release_to_seller';

  select count(*) into v_lost
  from public.dispute_decisions dd
  join public.disputes d on d.id = dd.dispute_id
  join public.orders o on o.id = d.order_id
  where o.seller_id = p_profile and dd.decision_type in ('partial_refund', 'full_refund');

  select coalesce(avg(r.rating), 0), count(r.id)
  into v_avg, v_reviews
  from public.reviews r
  where r.reviewed_user_id = p_profile and r.is_visible;

  select greatest(0, extract(epoch from (now() - p.created_at)) / (60 * 60 * 24 * 30.44)), p.is_verified
  into v_months, v_verified
  from public.profiles p
  where p.id = p_profile;

  select coalesce(t.disputes_abusive, 0), coalesce(t.manual_adjustment, 0)
  into v_abusive, v_manual
  from public.trust_scores t
  where t.profile_id = p_profile;
  v_abusive := coalesce(v_abusive, 0);
  v_manual := coalesce(v_manual, 0);

  v_score := 50
    + least(v_successful * 2, 25)
    + least(greatest(v_avg - 3, 0) * least(v_reviews, 10), 20)
    + least(v_months / 2, 10)
    + (case when v_verified then 10 else 0 end)
    - v_lost * 8
    - v_cancelled * 3
    - v_abusive * 20
    + v_manual;

  v_score := greatest(0, least(100, v_score));

  insert into public.trust_scores
    (profile_id, score, successful_transactions, disputes_opened, disputes_won, disputes_lost, disputes_abusive, cancellations, updated_at)
  values
    (p_profile, v_score, v_successful, v_opened, v_won, v_lost, v_abusive, v_cancelled, now())
  on conflict (profile_id) do update set
    score = excluded.score,
    successful_transactions = excluded.successful_transactions,
    disputes_opened = excluded.disputes_opened,
    disputes_won = excluded.disputes_won,
    disputes_lost = excluded.disputes_lost,
    cancellations = excluded.cancellations,
    updated_at = now();
end;
$$;

comment on function public.refresh_trust_score(uuid) is
  'Recalcule le score de confiance (0-100, base 50, + ajustement manuel admin). Appelée par triggers et par admin_adjust_trust_score.';

-- ---------- 4. Ajustement Trust Score par l''admin (Modération) ----------
create or replace function public.admin_adjust_trust_score(p_user_id uuid, p_delta integer, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_score integer;
begin
  if not public.has_admin_role('moderation') then
    raise exception 'not_authorized';
  end if;
  if p_user_id is null or not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'profile_not_found';
  end if;
  if exists (select 1 from public.admin_role_grants where user_id = p_user_id) then
    raise exception 'cannot_adjust_admin_account';
  end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 50 then
    raise exception 'invalid_delta';
  end if;
  if char_length(v_reason) < 10 then
    raise exception 'reason_too_short';
  end if;

  insert into public.trust_scores (profile_id, manual_adjustment)
  values (p_user_id, p_delta)
  on conflict (profile_id) do update
    set manual_adjustment = public.trust_scores.manual_adjustment + excluded.manual_adjustment;

  perform public.refresh_trust_score(p_user_id);

  insert into public.trust_events (profile_id, delta, source, reason, actor_id)
  values (p_user_id, p_delta, 'admin_adjustment', v_reason, auth.uid());

  perform public.admin_log('trust_score_adjust', 'profile', p_user_id::text,
    jsonb_build_object('delta', p_delta, 'reason', v_reason), 'moderation');

  select score into v_score from public.trust_scores where profile_id = p_user_id;
  return jsonb_build_object('profile_id', p_user_id, 'score', v_score);
end $$;

grant execute on function public.admin_adjust_trust_score(uuid, integer, text) to authenticated;

-- ---------- 5. Suspension / restauration de profil (Modération) ----------
create or replace function public.admin_set_profile_suspension(p_user_id uuid, p_suspend boolean, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.has_admin_role('moderation') then
    raise exception 'not_authorized';
  end if;
  if p_user_id is null or not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'profile_not_found';
  end if;
  if exists (select 1 from public.admin_role_grants where user_id = p_user_id) then
    raise exception 'cannot_suspend_admin_account';
  end if;
  if char_length(v_reason) < 10 then
    raise exception 'reason_too_short';
  end if;

  update public.profiles set is_suspended = p_suspend where id = p_user_id;

  -- Bannissement GoTrue en best effort (si la colonne existe sur ce projet).
  begin
    if p_suspend then
      update auth.users set banned_until = now() + interval '100 years' where id = p_user_id;
    else
      update auth.users set banned_until = null where id = p_user_id;
    end if;
  exception when undefined_column then
    null;
  end;

  insert into public.trust_events (profile_id, delta, source, reason, actor_id)
  values (p_user_id, 0, case when p_suspend then 'profile_suspended' else 'profile_restored' end, v_reason, auth.uid());

  perform public.admin_log(case when p_suspend then 'profile_suspended' else 'profile_restored' end,
    'profile', p_user_id::text, jsonb_build_object('reason', v_reason), 'moderation');

  return jsonb_build_object('profile_id', p_user_id, 'is_suspended', p_suspend);
end $$;

grant execute on function public.admin_set_profile_suspension(uuid, boolean, text) to authenticated;

-- ---------- 6. Trace d'amorçage dans le journal ----------
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'moderation_casquette_installed', 'migration', '202612310003', '{"phase": "moderation"}'::jsonb);
