-- Economia Media: moderated educational videos linked to creators and optional marketplace offers.
create table if not exists public.educational_videos (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  listing_id uuid references public.listings(id) on delete set null,
  title text not null check (char_length(title) between 5 and 160),
  slug text not null unique,
  description text not null check (char_length(description) between 20 and 3000),
  category text not null check (category in ('Entrepreneuriat', 'Marketing', 'Finance', 'Agriculture', 'Numérique', 'Opportunités')),
  level text not null default 'Tous niveaux' check (level in ('Débutant', 'Intermédiaire', 'Tous niveaux')),
  video_url text not null,
  storage_path text not null,
  thumbnail_url text,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  status public.content_status not null default 'pending',
  view_count bigint not null default 0,
  like_count bigint not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.video_views (
  video_id uuid not null references public.educational_videos(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  watched_seconds integer not null default 0 check (watched_seconds >= 0),
  completed boolean not null default false,
  viewed_at timestamptz not null default now(),
  primary key (video_id, viewer_id)
);

create table if not exists public.video_likes (
  video_id uuid not null references public.educational_videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (video_id, user_id)
);

create index if not exists educational_videos_status_created_idx on public.educational_videos(status, created_at desc);
create index if not exists educational_videos_creator_idx on public.educational_videos(creator_id, created_at desc);
create index if not exists educational_videos_category_idx on public.educational_videos(category, status);

drop trigger if exists educational_videos_set_updated_at on public.educational_videos;
create trigger educational_videos_set_updated_at before update on public.educational_videos
for each row execute function public.set_updated_at();

alter table public.educational_videos enable row level security;
alter table public.video_views enable row level security;
alter table public.video_likes enable row level security;

create policy "Published educational videos are public"
on public.educational_videos for select to anon, authenticated
using (status = 'published' or creator_id = (select auth.uid()) or public.is_admin());

create policy "Creators submit educational videos"
on public.educational_videos for insert to authenticated
with check (creator_id = (select auth.uid()) and status in ('draft', 'pending'));

create policy "Creators update educational videos"
on public.educational_videos for update to authenticated
using (creator_id = (select auth.uid()) or public.is_admin())
with check (creator_id = (select auth.uid()) or public.is_admin());

create policy "Creators delete educational videos"
on public.educational_videos for delete to authenticated
using (creator_id = (select auth.uid()) or public.is_admin());

create policy "Users read own video progress"
on public.video_views for select to authenticated
using (viewer_id = (select auth.uid()));

create policy "Users insert own video progress"
on public.video_views for insert to authenticated
with check (viewer_id = (select auth.uid()));

create policy "Users update own video progress"
on public.video_views for update to authenticated
using (viewer_id = (select auth.uid()))
with check (viewer_id = (select auth.uid()));

create policy "Users read own video likes"
on public.video_likes for select to authenticated
using (user_id = (select auth.uid()));

create policy "Users add own video likes"
on public.video_likes for insert to authenticated
with check (user_id = (select auth.uid()));

create policy "Users remove own video likes"
on public.video_likes for delete to authenticated
using (user_id = (select auth.uid()));

create or replace function public.register_video_view(target_video_id uuid, watched integer default 0, is_completed boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
  is_first_view boolean := false;
begin
  if current_user_id is null then return; end if;
  insert into public.video_views (video_id, viewer_id, watched_seconds, completed)
  values (target_video_id, current_user_id, greatest(watched, 0), is_completed)
  on conflict (video_id, viewer_id) do nothing;
  is_first_view := found;
  update public.video_views
  set watched_seconds = greatest(public.video_views.watched_seconds, greatest(watched, 0)),
      completed = public.video_views.completed or is_completed,
      viewed_at = now()
  where video_id = target_video_id and viewer_id = current_user_id;
  if is_first_view then
    update public.educational_videos set view_count = view_count + 1 where id = target_video_id;
  end if;
end;
$$;

grant execute on function public.register_video_view(uuid, integer, boolean) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('educational-videos', 'educational-videos', true, 52428800, array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Educational videos are publicly readable"
on storage.objects for select to anon, authenticated
using (bucket_id = 'educational-videos');

create policy "Creators upload own educational videos"
on storage.objects for insert to authenticated
with check (bucket_id = 'educational-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Creators update own educational videos"
on storage.objects for update to authenticated
using (bucket_id = 'educational-videos' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'educational-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Creators delete own educational videos"
on storage.objects for delete to authenticated
using (bucket_id = 'educational-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

grant select on public.educational_videos to anon;
grant select, insert, update, delete on public.educational_videos, public.video_views, public.video_likes to authenticated;