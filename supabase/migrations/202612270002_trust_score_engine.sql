-- ============================================================
-- Économia — Confiance v1 : moteur de score transparent
-- ------------------------------------------------------------
-- Score 0–100, base 50, recalculé automatiquement par triggers
-- (reviews / orders / disputes / dispute_decisions).
-- Lecture publique : politique existante "Trust scores are public".
-- La formule est volontairement simple et affichée telle quelle aux
-- utilisateurs (transparence = confiance) :
--   +2 par vente réussie (max 25)
--   +note moyenne × nombre d'avis (max 20)
--   +ancienneté du compte (max 10 mois cumulables /2)
--   +10 si le profil est vérifié (badge admin)
--   −8 par litige perdu, −3 par commande annulée, −20 par litige abusif
-- ============================================================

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

  select coalesce(t.disputes_abusive, 0) into v_abusive
  from public.trust_scores t
  where t.profile_id = p_profile;
  v_abusive := coalesce(v_abusive, 0);

  v_score := 50
    + least(v_successful * 2, 25)
    + least(greatest(v_avg - 3, 0) * least(v_reviews, 10), 20)
    + least(v_months / 2, 10)
    + (case when v_verified then 10 else 0 end)
    - v_lost * 8
    - v_cancelled * 3
    - v_abusive * 20;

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
  'Recalcule le score de confiance (0-100, base 50). Appelée par triggers reviews/orders/disputes/dispute_decisions.';

-- ------------------------------------------------------------
-- Badges calculés dynamiquement (rien à synchroniser)
-- ------------------------------------------------------------
create or replace view public.seller_badges as
select
  p.id as profile_id,
  array_remove(array[
    case when p.is_verified then 'Vendeur Vérifié' end,
    case when p.role = 'producer' then 'Producteur Local' end,
    case when t.successful_transactions >= 5 and t.score >= 75 then 'Top Vendeur' end,
    case when t.successful_transactions >= 3 and t.disputes_lost = 0 and t.score >= 60 then 'Fiable' end
  ], null) as badges
from public.profiles p
left join public.trust_scores t on t.profile_id = p.id
where not p.is_suspended;

grant select on public.seller_badges to anon, authenticated;

-- ------------------------------------------------------------
-- Triggers de recalcul
-- ------------------------------------------------------------
create or replace function public.trg_refresh_trust_review()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_trust_score(coalesce(new.reviewed_user_id, old.reviewed_user_id));
  return coalesce(new, old);
end;
$$;

create or replace function public.trg_refresh_trust_order()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_trust_score(new.seller_id);
  return new;
end;
$$;

create or replace function public.trg_refresh_trust_dispute()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_trust_score(
    (select o.seller_id from public.orders o where o.id = new.order_id)
  );
  return new;
end;
$$;

create or replace function public.trg_refresh_trust_decision()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_trust_score(
    (select o.seller_id
     from public.disputes d
     join public.orders o on o.id = d.order_id
     where d.id = new.dispute_id)
  );
  return new;
end;
$$;

drop trigger if exists reviews_refresh_trust on public.reviews;
create trigger reviews_refresh_trust after insert or update or delete on public.reviews
  for each row execute function public.trg_refresh_trust_review();

drop trigger if exists orders_refresh_trust on public.orders;
create trigger orders_refresh_trust after update of status, escrow_status on public.orders
  for each row execute function public.trg_refresh_trust_order();

drop trigger if exists disputes_refresh_trust on public.disputes;
create trigger disputes_refresh_trust after insert on public.disputes
  for each row execute function public.trg_refresh_trust_dispute();

drop trigger if exists dispute_decisions_refresh_trust on public.dispute_decisions;
create trigger dispute_decisions_refresh_trust after insert on public.dispute_decisions
  for each row execute function public.trg_refresh_trust_decision();

-- ------------------------------------------------------------
-- Backfill : recalcule le score de tous les profils existants
-- ------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in select id from public.profiles loop
    perform public.refresh_trust_score(r.id);
  end loop;
end;
$$;
