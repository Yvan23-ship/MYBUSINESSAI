-- =====================================================================
-- ECONOMIA — Casquette Trésorier (Phase 2)
-- Lecture seule sur la trésorerie : wallets, flux, escrows, MoMo.
-- Aucune écriture sur wallets / trust_scores / orders (rôle 'treasury').
-- Seule écriture autorisée : supervision MoMo (validation/rejet motivé),
-- déjà prévue par le schéma (admin_validated_at / rejected_reason).
-- Additive uniquement. Toutes les fonctions exigent AAL2 + rôle treasury
-- (super_admin implicitement accepté via has_admin_role()).
-- =====================================================================

-- ---------- 1. Vue d'ensemble (agrégats + réconciliation) ----------
create or replace function public.admin_treasury_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
  v_deposits numeric;
  v_payments numeric;
  v_wallets numeric;
begin
  if not public.has_admin_role('treasury') then
    raise exception 'not_authorized';
  end if;

  select coalesce(sum(amount) filter (where type = 'deposit'), 0),
         coalesce(sum(amount) filter (where type = 'order_payment'), 0)
    into v_deposits, v_payments
  from public.wallet_transactions;

  select coalesce(sum(balance), 0) into v_wallets from public.wallets;

  select jsonb_build_object(
    'currency', 'XAF',
    -- Wallets (solde détenu par la plateforme pour les comptes)
    'wallets_count', (select count(*) from public.wallets),
    'wallets_total', v_wallets,
    -- Ledger interne : dépôts vs paiements de commandes
    'tx_count', (select count(*) from public.wallet_transactions),
    'deposits_total', v_deposits,
    'order_payments_total', v_payments,
    'recon_delta', (v_deposits - v_payments) - v_wallets,
    'simulated_tx_count', (select count(*) from public.wallet_transactions where is_simulated),
    'simulated_tx_total', coalesce((select sum(amount) from public.wallet_transactions where is_simulated), 0),
    -- Escrows (fonds en transit, jamais chez la plateforme)
    'escrow_count', (select count(*) from public.escrow_transactions),
    'escrow_total', coalesce((select sum(amount) from public.escrow_transactions), 0),
    'escrow_escrowed_count', (select count(*) from public.escrow_transactions where status::text = 'escrowed'),
    'escrow_escrowed_total', coalesce((select sum(amount) from public.escrow_transactions where status::text = 'escrowed'), 0),
    'escrow_shipped_count', (select count(*) from public.escrow_transactions where status::text = 'shipped'),
    'escrow_shipped_total', coalesce((select sum(amount) from public.escrow_transactions where status::text = 'shipped'), 0),
    'escrow_simulated_count', (select count(*) from public.escrow_transactions where is_simulated),
    'escrow_simulated_total', coalesce((select sum(amount) from public.escrow_transactions where is_simulated), 0),
    -- Radar : escrows dormants > 72 h
    'stuck_72h_count', (select count(*) from public.escrow_transactions
                         where status::text in ('escrowed', 'shipped')
                           and created_at < now() - interval '72 hours'),
    'oldest_open_escrow_hours', coalesce((select extract(epoch from now() - min(created_at)) / 3600
                                            from public.escrow_transactions
                                           where status::text in ('escrowed', 'shipped')), 0),
    -- MoMo semi-manuel : supervisions en attente
    'momo_awaiting', (select count(*) from public.manual_payments where status = 'awaiting_payment'),
    'momo_claimed', (select count(*) from public.manual_payments where status = 'claimed_paid'),
    'momo_seller_confirmed', (select count(*) from public.manual_payments where status = 'seller_confirmed'),
    'momo_rejected', (select count(*) from public.manual_payments where status = 'rejected'),
    'momo_pending_amount', coalesce((select sum(amount) from public.manual_payments where status in ('claimed_paid', 'seller_confirmed')), 0)
  ) into v;

  return v;
end $$;

revoke all on function public.admin_treasury_overview() from public, anon;
grant execute on function public.admin_treasury_overview() to authenticated;

-- ---------- 2. Journal des flux (wallet + escrow), lecture paginée ----------
create or replace function public.admin_treasury_ledger(p_limit integer default 50)
returns table (
  kind text,
  ref text,
  counterparty text,
  amount numeric,
  currency text,
  is_simulated boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_admin_role('treasury') then
    raise exception 'not_authorized';
  end if;

  return query
  select x.kind, x.ref, x.counterparty, x.amount, x.currency, x.is_simulated, x.created_at
  from (
    select 'wallet_' || wt.type::text as kind,
           coalesce(wt.related_order_id::text, 'WALLET') as ref,
           coalesce(p.display_name, 'Compte') as counterparty,
           wt.amount,
           'XAF'::text as currency,
           wt.is_simulated,
           wt.created_at
    from public.wallet_transactions wt
    left join public.profiles p on p.id = wt.profile_id
    union all
    select 'escrow_' || et.status::text as kind,
           et.transaction_ref as ref,
           coalesce(o.order_number, 'Commande') as counterparty,
           et.amount,
           et.currency::text as currency,
           et.is_simulated,
           et.created_at
    from public.escrow_transactions et
    left join public.orders o on o.id = et.order_id
  ) x
  order by x.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 500));
end $$;

revoke all on function public.admin_treasury_ledger(integer) from public, anon;
grant execute on function public.admin_treasury_ledger(integer) to authenticated;

-- ---------- 3. Escrows détaillés avec âge (Radar) ----------
create or replace function public.admin_treasury_escrows(p_limit integer default 50)
returns table (
  transaction_ref text,
  order_number text,
  amount numeric,
  currency text,
  status text,
  is_simulated boolean,
  age_hours numeric,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_admin_role('treasury') then
    raise exception 'not_authorized';
  end if;

  return query
  select et.transaction_ref,
         coalesce(o.order_number, 'Commande') as order_number,
         et.amount,
         et.currency::text,
         et.status::text,
         et.is_simulated,
         round((extract(epoch from now() - et.created_at) / 3600)::numeric, 1) as age_hours,
         et.created_at
  from public.escrow_transactions et
  left join public.orders o on o.id = et.order_id
  order by et.created_at desc
  limit greatest(1, least(coalesce(p_limit, 50), 500));
end $$;

revoke all on function public.admin_treasury_escrows(integer) from public, anon;
grant execute on function public.admin_treasury_escrows(integer) to authenticated;

-- ---------- 4. Supervision MoMo (seule écriture, bornée et journalisée) ----------
-- Valider : uniquement depuis 'seller_confirmed' (le vendeur a déjà confirmé la réception).
-- Rejeter : depuis 'claimed_paid' ou 'seller_confirmed', motif ≥ 10 caractères obligatoire.
-- Ne touche JAMAIS wallets / trust_scores / orders.
create or replace function public.admin_validate_manual_payment(
  p_payment_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.manual_payments%rowtype;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if not public.has_admin_role('treasury') then
    raise exception 'not_authorized';
  end if;

  select * into v_payment from public.manual_payments where id = p_payment_id for update;
  if not found then
    raise exception 'Paiement introuvable.';
  end if;

  if p_approve then
    if v_payment.status <> 'seller_confirmed' then
      raise exception 'Validation possible uniquement après confirmation du vendeur (statut actuel : %).', v_payment.status;
    end if;
    update public.manual_payments
       set admin_validated_at = now(),
           admin_validated_by = auth.uid()
     where id = p_payment_id;
    perform public.admin_log('manual_payment_validate', 'manual_payment', p_payment_id::text,
      jsonb_build_object('reference', v_payment.reference, 'amount', v_payment.amount, 'currency', v_payment.currency),
      'treasury');
    return jsonb_build_object('status', 'validated', 'reference', v_payment.reference);
  else
    if v_payment.status not in ('claimed_paid', 'seller_confirmed') then
      raise exception 'Rejet possible uniquement sur un paiement déclaré ou confirmé (statut actuel : %).', v_payment.status;
    end if;
    if v_reason is null or char_length(v_reason) < 10 then
      raise exception 'Motif obligatoire (10 caractères minimum).';
    end if;
    update public.manual_payments
       set status = 'rejected',
           rejected_reason = v_reason,
           admin_validated_at = now(),
           admin_validated_by = auth.uid()
     where id = p_payment_id;
    perform public.admin_log('manual_payment_reject', 'manual_payment', p_payment_id::text,
      jsonb_build_object('reference', v_payment.reference, 'amount', v_payment.amount, 'reason', v_reason),
      'treasury');
    return jsonb_build_object('status', 'rejected', 'reference', v_payment.reference);
  end if;
end $$;

revoke all on function public.admin_validate_manual_payment(uuid, boolean, text) from public, anon;
grant execute on function public.admin_validate_manual_payment(uuid, boolean, text) to authenticated;

-- ---------- 5. Trace d'installation dans le journal chaîné ----------
insert into public.admin_audit_log (actor_id, actor_role, action, target_type, target_id, detail)
values (null, 'system', 'tresorerie_casquette_installed', 'migration', '202612310005',
        '{"phase": "phase2", "mode": "read_only + momo_supervision"}'::jsonb);
