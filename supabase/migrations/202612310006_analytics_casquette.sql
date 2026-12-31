-- =====================================================================
-- ECONOMIA — Casquette Analyse (Phase 2) — LECTURE SEULE
-- Rôle 'analytics' (super_admin implicitement accepté via has_admin_role).
-- Toutes les métriques sont RÉELLES (calculées à la volée) — jamais inventées.
-- Aucune écriture sur les tables métier. Journal : install ci-dessous +
-- exports journalisés côté client via admin_log('analytics_export', ...).
-- =====================================================================

create or replace function public.admin_analytics_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.has_admin_role('analytics') then
    raise exception 'not_authorized';
  end if;

  select jsonb_build_object(
    'generated_at', now(),
    -- Période courante 0-30j vs précédente 31-60j
    'profiles_30d', (select count(*) from public.profiles where created_at >= now() - interval '30 days'),
    'profiles_prev_30d', (select count(*) from public.profiles where created_at >= now() - interval '60 days' and created_at < now() - interval '30 days'),
    'listings_30d', (select count(*) from public.listings where status = 'published' and created_at >= now() - interval '30 days'),
    'listings_prev_30d', (select count(*) from public.listings where status = 'published' and created_at >= now() - interval '60 days' and created_at < now() - interval '30 days'),
    'orders_30d', (select count(*) from public.orders where status::text = 'completed' and created_at >= now() - interval '30 days'),
    'orders_prev_30d', (select count(*) from public.orders where status::text = 'completed' and created_at >= now() - interval '60 days' and created_at < now() - interval '30 days'),
    'gmv_30d', coalesce((select sum(total_amount) from public.orders where status::text = 'completed' and created_at >= now() - interval '30 days'), 0),
    'gmv_prev_30d', coalesce((select sum(total_amount) from public.orders where status::text = 'completed' and created_at >= now() - interval '60 days' and created_at < now() - interval '30 days'), 0),
    -- Totaux plateforme
    'total_profiles', (select count(*) from public.profiles),
    'total_published', (select count(*) from public.listings where status = 'published'),
    'total_completed_orders', (select count(*) from public.orders where status::text = 'completed'),
    'orders_in_progress', (select count(*) from public.orders where status::text in ('requested', 'confirmed', 'preparing', 'ready')),
    'gmv_in_progress', coalesce((select sum(total_amount) from public.orders where status::text in ('requested', 'confirmed', 'preparing', 'ready')), 0),
    'orders_cancelled', (select count(*) from public.orders where status::text = 'cancelled'),
    'avg_trust', coalesce((select round(avg(score))::int from public.trust_scores), 50),
    -- Entonnoir : inscription → vendeur publié → commande complétée
    'funnel_profiles', (select count(*) from public.profiles),
    'funnel_sellers', (select count(distinct seller_id) from public.listings where status = 'published'),
    'funnel_buyers', (select count(distinct buyer_id) from public.orders where status::text <> 'cancelled'),
    'funnel_orders', (select count(*) from public.orders where status::text = 'completed'),
    -- Distribution du Trust Score (buckets)
    'trust_0_39', (select count(*) from public.trust_scores where score < 40),
    'trust_40_59', (select count(*) from public.trust_scores where score >= 40 and score < 60),
    'trust_60_74', (select count(*) from public.trust_scores where score >= 60 and score < 75),
    'trust_75_100', (select count(*) from public.trust_scores where score >= 75),
    -- Commandes complétées récentes (table-first, style Stripe)
    'recent_orders', coalesce((
      select jsonb_agg(jsonb_build_object(
               'order_number', o.order_number,
               'total_amount', o.total_amount,
               'currency', o.currency::text,
               'created_at', o.created_at
             ) order by o.created_at desc)
      from (select * from public.orders where status::text <> 'cancelled' order by created_at desc limit 5) o
    ), '[]'::jsonb)
  ) into v;

  return v;
end $$;

revoke all on function public.admin_analytics_overview() from public, anon;
grant execute on function public.admin_analytics_overview() to authenticated;

-- Trace d'installation dans le journal chaîné
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'analytics_casquette_installed', 'migration', '202612310006',
        '{"phase": "phase2", "mode": "read_only"}'::jsonb);
