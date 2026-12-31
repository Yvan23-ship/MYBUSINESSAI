-- =====================================================================
-- ECONOMIA — Boost sponsorisé ("Pub Économia")
-- Un vendeur peut booster SON annonce ou SA vidéo : forfait fixe,
-- fonds SIMULÉS débités côté edge function (service role) via le
-- portefeuille Ecocash. Placements visibles publiquement (badge « Sponsorisé »
-- + priorité d'affichage), lecture via RPC — aucune ligne exposée directement.
-- Wallet / Trust Score / commandes : jamais modifiés ici.
-- =====================================================================

-- Nouveau type de mouvement wallet
alter table public.wallet_transactions drop constraint if exists wallet_transactions_type_check;
alter table public.wallet_transactions add constraint wallet_transactions_type_check
  check (type = any (array['deposit', 'withdrawal', 'order_payment', 'order_refund', 'order_release', 'boost']));

create table if not exists public.sponsored_placements (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('listing', 'educational_video')),
  target_id uuid not null,
  package_id text not null check (package_id in ('boost_24h', 'boost_72h', 'boost_7d')),
  amount numeric(12, 2) not null check (amount > 0),
  status text not null default 'active' check (status in ('active', 'ended', 'cancelled')),
  created_at timestamptz not null default now(),
  ends_at timestamptz not null
);

alter table public.sponsored_placements enable row level security;
-- Aucune policy : écriture uniquement par l'edge function (service role),
-- lecture publique uniquement des IDs actifs via fetch_active_sponsored().

create index if not exists sponsored_placements_target_idx
  on public.sponsored_placements (target_type, target_id, status, ends_at);
create index if not exists sponsored_placements_advertiser_idx
  on public.sponsored_placements (advertiser_id, created_at desc);

-- Lecture publique : quels contenus sont boostés en ce moment (IDs uniquement,
-- ni montants, ni identité de l'annonceur, ni dates exactes).
create or replace function public.fetch_active_sponsored()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('targetType', target_type, 'targetId', target_id)), '[]'::jsonb)
  from (
    select target_type, target_id
    from public.sponsored_placements
    where status = 'active' and ends_at > now()
    order by ends_at desc
    limit 100
  ) s
$$;

revoke all on function public.fetch_active_sponsored() from public;
grant execute on function public.fetch_active_sponsored() to anon, authenticated;

-- Trace d'installation
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'sponsored_boosts_installed', 'migration', '202612310011',
        '{"packages": ["boost_24h", "boost_72h", "boost_7d"], "wallet_type": "boost"}'::jsonb);
