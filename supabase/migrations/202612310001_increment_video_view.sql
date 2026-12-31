-- Compteur de vues réel pour Économia Media.
-- Fonction SECURITY DEFINER : incrémente view_count sans ouvrir les droits d'écriture directs.
create or replace function public.increment_video_view(p_video_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update educational_videos
     set view_count = coalesce(view_count, 0) + 1
   where id = p_video_id;
$$;
revoke all on function public.increment_video_view(uuid) from public;
grant execute on function public.increment_video_view(uuid) to anon, authenticated;
