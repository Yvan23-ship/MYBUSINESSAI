-- ============================================================
-- Économia — Paiement Mobile Money semi-manuel (pré-financement)
-- ------------------------------------------------------------
-- Flow acheteur → vendeur SANS argent qui transite par la plateforme :
--   1. createManualPayment() : ligne créée avec référence unique ECON-…,
--      l'acheteur envoie le MoMo hors app (lien/instruction affichés).
--   2. L'acheteur clique « J'ai payé » → statut claimed_paid.
--   3. Le vendeur VÉRIFIE SON COMPTE MoMo puis clique « J'ai reçu »
--      → statut seller_confirmed, commande passée en 'completed'.
--   4. L'admin supervise (admin_validated_at) ou rejette avec motif.
-- Aucune clé API requise : c'est volontaire (pré-financement).
-- Quand la trésorerie arrivera, escrow automatisé branchera ICI.
-- ============================================================

-- ------------------------------------------------------------
-- Réglages plateforme éditables par l'admin (numéros MoMo…)
-- ------------------------------------------------------------
create table if not exists public.platform_settings (
  key text primary key,
  value text not null,
  description text,
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

drop policy if exists "platform settings are public" on public.platform_settings;
create policy "platform settings are public" on public.platform_settings for select using (true);

drop policy if exists "admins edit platform settings" on public.platform_settings;
create policy "admins edit platform settings" on public.platform_settings
  for all using (public.is_admin()) with check (public.is_admin());

insert into public.platform_settings (key, value, description) values
  ('momo_mtn_number',  '67 00 00 00 00 (à configurer par l''administration)', 'Numéro MTN Mobile Money marchand vers lequel les acheteurs paient.'),
  ('momo_orange_number','69 00 00 00 00 (à configurer par l''administration)', 'Numéro Orange Money marchand vers lequel les acheteurs paient.'),
  ('momo_payment_name', 'Économia SARL', 'Nom affiché côté MoMo à l''envoi (si le marchand a un nom).'),
  ('momo_instructions', 'Envoyez EXACTEMENT le montant affiché avec la référence ECON-… en motif. Conservez la capture d''écran du SMS de confirmation — elle pourra être demandée.', 'Consignes affichées à l''acheteur avant/après paiement.')
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- Paiements semi-manuels MoMo
-- ------------------------------------------------------------
create table if not exists public.manual_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  reference text not null unique,
  method text not null check (method in ('mtn_momo', 'orange_money')),
  amount numeric not null check (amount > 0),
  currency text not null default 'XAF',
  sender_name text,
  sender_phone text,
  buyer_note text,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'claimed_paid', 'seller_confirmed', 'rejected')),
  receipt_url text,
  buyer_claimed_at timestamptz,
  seller_confirmed_at timestamptz,
  admin_validated_at timestamptz,
  admin_validated_by uuid references public.profiles(id),
  rejected_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists manual_payments_status_idx on public.manual_payments(status, created_at desc);
create index if not exists manual_payments_order_idx on public.manual_payments(order_id);

alter table public.manual_payments enable row level security;

drop policy if exists "buyer creates payment for own order" on public.manual_payments;
create policy "buyer creates payment for own order" on public.manual_payments
  for insert to authenticated
  with check (exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = (select auth.uid())));

drop policy if exists "parties and admin view payments" on public.manual_payments;
create policy "parties and admin view payments" on public.manual_payments
  for select using (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = (select auth.uid()))
    or exists (select 1 from public.orders o where o.id = order_id and o.seller_id = (select auth.uid()))
  );

drop policy if exists "buyer claims own payment" on public.manual_payments;
create policy "buyer claims own payment" on public.manual_payments
  for update using (
    exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = (select auth.uid()))
  ) with check (
    exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = (select auth.uid()))
  );

drop policy if exists "seller confirms own sale payment" on public.manual_payments;
create policy "seller confirms own sale payment" on public.manual_payments
  for update using (
    exists (select 1 from public.orders o where o.id = order_id and o.seller_id = (select auth.uid()))
  ) with check (
    exists (select 1 from public.orders o where o.id = order_id and o.seller_id = (select auth.uid()))
  );

drop policy if exists "admins manage payments" on public.manual_payments;
create policy "admins manage payments" on public.manual_payments
  for all using (public.is_admin()) with check (public.is_admin());

drop trigger if exists manual_payments_set_updated_at on public.manual_payments;
create trigger manual_payments_set_updated_at before update on public.manual_payments
  for each row execute function public.set_updated_at();

-- Référence unique lisible : ECON-XXXXXXXX (hex majuscule, sans 0O1I)
create or replace function public.generate_manual_payment_reference()
returns text
language sql
as $$
  select 'ECON-' || upper(substr(translate(md5(random()::text || clock_timestamp()::text), '01o0', 'aAZz'), 1, 8));
$$;

-- Notifications aux deux parties à chaque changement d'état clé
create or replace function public.notify_manual_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_seller uuid;
  v_buyer uuid;
  v_title text;
  v_body text;
  v_target uuid;
begin
  select o.seller_id, o.buyer_id into v_seller, v_buyer
  from public.orders o where o.id = new.order_id;

  if tg_op = 'INSERT' then
    return new;
  end if;

  if new.status = 'claimed_paid' and old.status is distinct from new.status then
    v_target := v_seller;
    v_title := 'Paiement déclaré';
    v_body := 'Un acheteur a déclaré avoir payé ' || new.reference || '. Vérifiez votre compte Mobile Money.';
  elsif new.status = 'seller_confirmed' and old.status is distinct from new.status then
    v_target := v_buyer;
    v_title := 'Paiement confirmé';
    v_body := 'Le vendeur a confirmé la réception de ' || new.reference || '. Merci ! Vous pouvez laisser un avis.';
  elsif new.status = 'rejected' and old.status is distinct from new.status then
    v_target := v_buyer;
    v_title := 'Paiement refusé';
    v_body := 'Paiement ' || new.reference || ' refusé : ' || coalesce(new.rejected_reason, 'motif non précisé');
  else
    return new;
  end if;

  insert into public.notifications (user_id, kind, title, body, data)
  values (v_target, 'order', v_title, v_body, jsonb_build_object('order_id', new.order_id, 'reference', new.reference));
  return new;
end;
$$;

drop trigger if exists manual_payments_notify on public.manual_payments;
create trigger manual_payments_notify after insert or update on public.manual_payments
  for each row execute function public.notify_manual_payment();

-- Quand le vendeur confirme l'encaissement, la commande passe 'completed'
create or replace function public.complete_order_on_payment_confirm()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'seller_confirmed' and old.status is distinct from new.status then
    update public.orders
      set status = 'completed', updated_at = now()
      where id = new.order_id and status <> 'completed';
  end if;
  return new;
end;
$$;

drop trigger if exists manual_payments_complete_order on public.manual_payments;
create trigger manual_payments_complete_order after update on public.manual_payments
  for each row execute function public.complete_order_on_payment_confirm();
