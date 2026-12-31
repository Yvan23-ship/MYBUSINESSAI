-- ============================================================
-- Économia — Opportunités économiques (investissement, financement,
-- commercial, transport, partenariats, demandes professionnelles)
-- Lecture publique des opportunités publiées ; création réservée aux
-- membres authentifiés ; modération a posteriori (admin peut masquer).
-- ============================================================

do $$ begin
  create type public.opportunity_type as enum (
    'investment',
    'financing',
    'commercial',
    'transport',
    'partnership',
    'professional'
  );
exception when duplicate_object then null; end $$;

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  type public.opportunity_type not null,
  title text not null check (char_length(title) between 4 and 140),
  description text not null check (char_length(description) between 10 and 1200),
  city text,
  budget_amount numeric(14, 2),
  currency text not null default 'XAF',
  status text not null default 'published' check (status in ('published', 'hidden', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists opportunities_status_created_idx on public.opportunities(status, created_at desc);
create index if not exists opportunities_type_idx on public.opportunities(type);
create index if not exists opportunities_author_idx on public.opportunities(author_id);

alter table public.opportunities enable row level security;

drop policy if exists "opportunities are publicly readable" on public.opportunities;
create policy "opportunities are publicly readable" on public.opportunities
  for select using (status = 'published' or public.is_admin() or author_id = (select auth.uid()));

drop policy if exists "members create opportunities" on public.opportunities;
create policy "members create opportunities" on public.opportunities
  for insert to authenticated with check (author_id = (select auth.uid()));

drop policy if exists "authors update own opportunities" on public.opportunities;
create policy "authors update own opportunities" on public.opportunities
  for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));

drop policy if exists "authors delete own opportunities" on public.opportunities;
create policy "authors delete own opportunities" on public.opportunities
  for delete to authenticated using (author_id = (select auth.uid()));

drop policy if exists "admins moderate opportunities" on public.opportunities;
create policy "admins moderate opportunities" on public.opportunities
  for all using (public.is_admin()) with check (public.is_admin());

drop trigger if exists opportunities_set_updated_at on public.opportunities;
create trigger opportunities_set_updated_at before update on public.opportunities
  for each row execute function public.set_updated_at();
