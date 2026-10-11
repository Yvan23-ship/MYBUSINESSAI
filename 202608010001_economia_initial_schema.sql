-- Economia MVP database: marketplace, stories, messaging, orders, moderation and AI usage.
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

do $$ begin
  create type public.user_role as enum ('buyer', 'seller', 'producer', 'service_provider', 'entrepreneur', 'creator', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.listing_kind as enum ('product', 'service');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.content_status as enum ('draft', 'pending', 'published', 'hidden', 'rejected', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum ('requested', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 100),
  role public.user_role not null default 'buyer',
  phone text,
  avatar_url text,
  bio text check (char_length(bio) <= 600),
  country text default 'Cameroun',
  city text,
  is_verified boolean not null default false,
  is_suspended boolean not null default false,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text check (char_length(description) <= 1500),
  sector text,
  logo_url text,
  cover_url text,
  phone text,
  email text,
  country text default 'Cameroun',
  city text,
  address text,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  is_verified boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  icon text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  category_id uuid not null references public.categories(id),
  kind public.listing_kind not null default 'product',
  title text not null check (char_length(title) between 3 and 140),
  slug text not null unique,
  description text not null check (char_length(description) between 10 and 4000),
  price numeric(14, 2) not null default 0 check (price >= 0),
  currency char(3) not null default 'XAF',
  price_unit text,
  quantity numeric(12, 2) check (quantity is null or quantity >= 0),
  availability_text text,
  country text default 'Cameroun',
  city text,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  status public.content_status not null default 'pending',
  is_negotiable boolean not null default false,
  view_count bigint not null default 0,
  favorite_count bigint not null default 0,
  published_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  storage_path text not null,
  public_url text not null,
  alt_text text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  listing_id uuid references public.listings(id) on delete set null,
  title text not null check (char_length(title) between 2 and 280),
  media_type text not null default 'image' check (media_type in ('image', 'video')),
  media_url text not null,
  thumbnail_url text,
  status public.content_status not null default 'pending',
  view_count bigint not null default 0,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  attachment_url text,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('ECO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))),
  buyer_id uuid not null references public.profiles(id),
  seller_id uuid not null references public.profiles(id),
  listing_id uuid not null references public.listings(id),
  quantity numeric(12, 2) not null default 1 check (quantity > 0),
  unit_price numeric(14, 2) not null check (unit_price >= 0),
  total_amount numeric(14, 2) not null check (total_amount >= 0),
  currency char(3) not null default 'XAF',
  status public.order_status not null default 'requested',
  buyer_note text,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id),
  reviewed_user_id uuid not null references public.profiles(id),
  listing_id uuid references public.listings(id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1200),
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  listing_id uuid references public.listings(id) on delete set null,
  story_id uuid references public.stories(id) on delete set null,
  reported_user_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  details text check (char_length(details) <= 1600),
  status public.report_status not null default 'open',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (listing_id is not null or story_id is not null or reported_user_id is not null)
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  session_key text,
  title text not null default 'Nouvelle conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_id is not null or session_key is not null)
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 8000),
  model text,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);

-- Stores only a SHA-256 fingerprint, never a raw IP address.
create table if not exists public.ai_requests (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  client_hash text not null,
  model text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);

create index if not exists listings_seller_idx on public.listings(seller_id);
create index if not exists listings_category_status_idx on public.listings(category_id, status);
create index if not exists listings_city_idx on public.listings(city);
create index if not exists listings_title_trgm_idx on public.listings using gin(title gin_trgm_ops);
create index if not exists stories_active_idx on public.stories(status, expires_at desc);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id, created_at);
create index if not exists orders_buyer_idx on public.orders(buyer_id, created_at desc);
create index if not exists orders_seller_idx on public.orders(seller_id, created_at desc);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);
create index if not exists reports_status_idx on public.reports(status, created_at desc);
create index if not exists ai_requests_limit_idx on public.ai_requests(client_hash, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists businesses_set_updated_at on public.businesses;
create trigger businesses_set_updated_at before update on public.businesses for each row execute function public.set_updated_at();
drop trigger if exists listings_set_updated_at on public.listings;
create trigger listings_set_updated_at before update on public.listings for each row execute function public.set_updated_at();
drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at before update on public.conversations for each row execute function public.set_updated_at();
drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at before update on public.orders for each row execute function public.set_updated_at();
drop trigger if exists ai_conversations_set_updated_at on public.ai_conversations;
create trigger ai_conversations_set_updated_at before update on public.ai_conversations for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, new.phone, 'Membre Economia'), '@', 1)),
    coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'buyer'),
    new.phone
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and not is_suspended
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.is_conversation_member(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = target_conversation_id
      and user_id = (select auth.uid())
  );
$$;

grant execute on function public.is_conversation_member(uuid) to authenticated;

create or replace function public.start_conversation(target_listing_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  target_seller_id uuid;
  result_id uuid;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  select seller_id into target_seller_id
  from public.listings
  where id = target_listing_id and status = 'published';
  if target_seller_id is null then raise exception 'Listing unavailable'; end if;
  if target_seller_id = current_user_id then raise exception 'Cannot contact yourself'; end if;

  select c.id into result_id
  from public.conversations c
  where c.listing_id = target_listing_id
    and exists (select 1 from public.conversation_members cm where cm.conversation_id = c.id and cm.user_id = current_user_id)
    and exists (select 1 from public.conversation_members cm where cm.conversation_id = c.id and cm.user_id = target_seller_id)
  limit 1;

  if result_id is null then
    insert into public.conversations (listing_id) values (target_listing_id) returning id into result_id;
    insert into public.conversation_members (conversation_id, user_id)
    values (result_id, current_user_id), (result_id, target_seller_id);
  end if;
  return result_id;
end;
$$;

create or replace function public.create_order_request(target_listing_id uuid, requested_quantity numeric default 1, note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  listing_record record;
  result_id uuid;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  if requested_quantity <= 0 then raise exception 'Quantity must be positive'; end if;
  select id, seller_id, price, currency into listing_record
  from public.listings where id = target_listing_id and status = 'published';
  if listing_record.id is null then raise exception 'Listing unavailable'; end if;
  if listing_record.seller_id = current_user_id then raise exception 'Cannot order your own listing'; end if;

  insert into public.orders (buyer_id, seller_id, listing_id, quantity, unit_price, total_amount, currency, buyer_note)
  values (current_user_id, listing_record.seller_id, listing_record.id, requested_quantity, listing_record.price, listing_record.price * requested_quantity, listing_record.currency, note)
  returning id into result_id;
  return result_id;
end;
$$;

create or replace function public.toggle_favorite(target_listing_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  was_added boolean;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  if exists (select 1 from public.favorites where user_id = current_user_id and listing_id = target_listing_id) then
    delete from public.favorites where user_id = current_user_id and listing_id = target_listing_id;
    update public.listings set favorite_count = greatest(0, favorite_count - 1) where id = target_listing_id;
    was_added := false;
  else
    insert into public.favorites (user_id, listing_id) values (current_user_id, target_listing_id);
    update public.listings set favorite_count = favorite_count + 1 where id = target_listing_id;
    was_added := true;
  end if;
  return was_added;
end;
$$;

create or replace function public.register_story_view(target_story_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then return; end if;
  insert into public.story_views (story_id, viewer_id) values (target_story_id, current_user_id)
  on conflict do nothing;
  if found then update public.stories set view_count = view_count + 1 where id = target_story_id; end if;
end;
$$;

grant execute on function public.start_conversation(uuid) to authenticated;
grant execute on function public.create_order_request(uuid, numeric, text) to authenticated;
grant execute on function public.toggle_favorite(uuid) to authenticated;
grant execute on function public.register_story_view(uuid) to authenticated;

create or replace function public.notify_new_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, title, body, data)
  values (new.seller_id, 'order', 'Nouvelle demande', 'Un client souhaite réserver votre offre.', jsonb_build_object('order_id', new.id, 'listing_id', new.listing_id));
  return new;
end;
$$;

drop trigger if exists orders_notify_seller on public.orders;
create trigger orders_notify_seller after insert on public.orders for each row execute function public.notify_new_order();

create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, title, body, data)
  select cm.user_id, 'message', 'Nouveau message', left(new.body, 160), jsonb_build_object('conversation_id', new.conversation_id)
  from public.conversation_members cm
  where cm.conversation_id = new.conversation_id and cm.user_id <> new.sender_id;
  return new;
end;
$$;

drop trigger if exists messages_notify_members on public.messages;
create trigger messages_notify_members after insert on public.messages for each row execute function public.notify_new_message();

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.categories enable row level security;
alter table public.listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.favorites enable row level security;
alter table public.stories enable row level security;
alter table public.story_views enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.orders enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_requests enable row level security;

create policy "Profiles are public" on public.profiles for select to anon, authenticated using (not is_suspended or public.is_admin());
create policy "Users update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id or public.is_admin()) with check ((select auth.uid()) = id or public.is_admin());

create policy "Active businesses are public" on public.businesses for select to anon, authenticated using (is_active or owner_id = (select auth.uid()) or public.is_admin());
create policy "Owners create businesses" on public.businesses for insert to authenticated with check (owner_id = (select auth.uid()) or public.is_admin());
create policy "Owners update businesses" on public.businesses for update to authenticated using (owner_id = (select auth.uid()) or public.is_admin()) with check (owner_id = (select auth.uid()) or public.is_admin());
create policy "Owners delete businesses" on public.businesses for delete to authenticated using (owner_id = (select auth.uid()) or public.is_admin());

create policy "Categories are public" on public.categories for select to anon, authenticated using (is_active or public.is_admin());
create policy "Admins manage categories" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Published listings are public" on public.listings for select to anon, authenticated using (status = 'published' or seller_id = (select auth.uid()) or public.is_admin());
create policy "Sellers create listings" on public.listings for insert to authenticated with check (seller_id = (select auth.uid()) and status in ('draft', 'pending'));
create policy "Sellers update listings" on public.listings for update to authenticated using (seller_id = (select auth.uid()) or public.is_admin()) with check (seller_id = (select auth.uid()) or public.is_admin());
create policy "Sellers delete listings" on public.listings for delete to authenticated using (seller_id = (select auth.uid()) or public.is_admin());

create policy "Public listing images" on public.listing_images for select to anon, authenticated using (exists (select 1 from public.listings l where l.id = listing_id and (l.status = 'published' or l.seller_id = (select auth.uid()) or public.is_admin())));
create policy "Owners manage listing images" on public.listing_images for all to authenticated using (exists (select 1 from public.listings l where l.id = listing_id and (l.seller_id = (select auth.uid()) or public.is_admin()))) with check (exists (select 1 from public.listings l where l.id = listing_id and (l.seller_id = (select auth.uid()) or public.is_admin())));

create policy "Users read own favorites" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "Users add own favorites" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users remove own favorites" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

create policy "Active stories are public" on public.stories for select to anon, authenticated using ((status = 'published' and expires_at > now()) or author_id = (select auth.uid()) or public.is_admin());
create policy "Authors create stories" on public.stories for insert to authenticated with check (author_id = (select auth.uid()) and status in ('draft', 'pending'));
create policy "Authors update stories" on public.stories for update to authenticated using (author_id = (select auth.uid()) or public.is_admin()) with check (author_id = (select auth.uid()) or public.is_admin());
create policy "Authors delete stories" on public.stories for delete to authenticated using (author_id = (select auth.uid()) or public.is_admin());
create policy "Users manage own story views" on public.story_views for all to authenticated using (viewer_id = (select auth.uid())) with check (viewer_id = (select auth.uid()));

create policy "Members read conversations" on public.conversations for select to authenticated using (public.is_conversation_member(id) or public.is_admin());
create policy "Authenticated create conversations" on public.conversations for insert to authenticated with check (true);
create policy "Members read membership" on public.conversation_members for select to authenticated using (public.is_conversation_member(conversation_id) or public.is_admin());
create policy "Users join conversations" on public.conversation_members for insert to authenticated with check (user_id = (select auth.uid()) or public.is_admin());
create policy "Members read messages" on public.messages for select to authenticated using (public.is_conversation_member(conversation_id) or public.is_admin());
create policy "Members send messages" on public.messages for insert to authenticated with check (sender_id = (select auth.uid()) and public.is_conversation_member(conversation_id));

create policy "Participants read orders" on public.orders for select to authenticated using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or public.is_admin());
create policy "Buyers create orders" on public.orders for insert to authenticated with check (buyer_id = (select auth.uid()) and buyer_id <> seller_id);
create policy "Participants update orders" on public.orders for update to authenticated using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or public.is_admin()) with check (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or public.is_admin());

create policy "Visible reviews are public" on public.reviews for select to anon, authenticated using (is_visible or reviewer_id = (select auth.uid()) or public.is_admin());
create policy "Buyers review completed orders" on public.reviews for insert to authenticated with check (reviewer_id = (select auth.uid()) and exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = (select auth.uid()) and o.status = 'completed'));

create policy "Users read notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Users update notifications" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Users create reports" on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "Users read own reports" on public.reports for select to authenticated using (reporter_id = (select auth.uid()) or public.is_admin());
create policy "Admins update reports" on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Users manage AI conversations" on public.ai_conversations for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users read AI messages" on public.ai_messages for select to authenticated using (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = (select auth.uid())));
create policy "Users create AI messages" on public.ai_messages for insert to authenticated with check (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = (select auth.uid())));
-- No client policy for ai_requests: only the Edge Function secret key can access it.

insert into public.categories (name, slug, description, icon, sort_order)
values
  ('Agriculture', 'agriculture', 'Produits agricoles et élevage', 'leaf', 10),
  ('Artisanat', 'artisanat', 'Créations et savoir-faire locaux', 'hammer', 20),
  ('Mode', 'mode', 'Vêtements, accessoires et textile', 'shirt', 30),
  ('Maison', 'maison', 'Mobilier, décoration et immobilier', 'home', 40),
  ('Services', 'services', 'Prestations professionnelles', 'wrench', 50),
  ('Technologie', 'technologie', 'Produits et services numériques', 'laptop', 60),
  ('Formation', 'formation', 'Cours et accompagnement', 'graduation-cap', 70)
on conflict (slug) do update set description = excluded.description, icon = excluded.icon, sort_order = excluded.sort_order;

-- Public media buckets. Limit uploads in the dashboard as an additional safeguard.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('listings', 'listings', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('stories', 'stories', true, 26214400, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4'])
on conflict (id) do nothing;

create policy "Public media is readable" on storage.objects for select to anon, authenticated using (bucket_id in ('avatars', 'listings', 'stories'));
create policy "Users upload own media" on storage.objects for insert to authenticated with check (bucket_id in ('avatars', 'listings', 'stories') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users update own media" on storage.objects for update to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text) with check ((storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users delete own media" on storage.objects for delete to authenticated using ((storage.foldername(name))[1] = (select auth.uid())::text);

grant usage on schema public to anon, authenticated;
grant select (id, display_name, role, avatar_url, bio, country, city, is_verified, created_at) on public.profiles to anon, authenticated;
grant update (display_name, role, phone, avatar_url, bio, country, city, last_seen_at, updated_at) on public.profiles to authenticated;
grant select on public.businesses, public.categories, public.listings, public.listing_images, public.stories, public.reviews to anon;
grant select, insert, update, delete on
  public.businesses, public.categories, public.listings, public.listing_images,
  public.favorites, public.stories, public.story_views, public.conversations,
  public.conversation_members, public.messages, public.orders, public.reviews,
  public.notifications, public.reports, public.ai_conversations, public.ai_messages
to authenticated;
grant usage, select on all sequences in schema public to authenticated;