-- Étend le check de public.reports pour accepter video_id comme cible de signalement.
-- La contrainte initiale (202608010001) imposait listing_id/story_id/reported_user_id non nuls.
alter table public.reports drop constraint if exists reports_check;
alter table public.reports
  add constraint reports_check
  check (listing_id is not null or story_id is not null or reported_user_id is not null or video_id is not null);
